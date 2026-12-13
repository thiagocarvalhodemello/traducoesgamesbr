import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FileArchive,
  FolderGit2,
  Gamepad2,
  HardDrive,
  Loader2,
  ShieldCheck,
  Terminal,
  Upload,
  Wrench,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { ProjectEntry, RepoPatchFile } from '../types/portal';
import {
  downloadBinaryWithProgress,
  fetchRepoPatchFiles,
} from '../utils/githubApi';
import { crc32, hasSnesCopierHeader, hex8 } from '../utils/patchers/crc32';
import {
  applyPatchToRom,
  buildPatchedFileName,
} from '../utils/patchers';

interface LogEntry {
  id: number;
  text: string;
  level: 'info' | 'ok' | 'err' | 'warn';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export const PatcherPage: React.FC = () => {
  const { config, adminSession } = usePortal();
  const [searchParams, setSearchParams] = useSearchParams();

  const availableProjects = useMemo(
    () =>
      [...config.projects]
        .filter((p) => p.visible && !p.isDemo)
        .sort((a, b) => a.order - b.order),
    [config.projects],
  );

  const [patchSourceMode, setPatchSourceMode] = useState<'portal' | 'local'>(
    'portal',
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    () => searchParams.get('projeto') || '',
  );

  const selectedProject: ProjectEntry | null = useMemo(
    () => availableProjects.find((p) => p.id === selectedProjectId) ?? null,
    [availableProjects, selectedProjectId],
  );

  // Repo patches discovery
  const [repoPatches, setRepoPatches] = useState<RepoPatchFile[]>([]);
  const [loadingPatches, setLoadingPatches] = useState(false);
  const [patchDiscoveryError, setPatchDiscoveryError] = useState<string | null>(
    null,
  );
  const [selectedRepoPatchPath, setSelectedRepoPatchPath] = useState<string>('');

  // Local patch file
  const [localPatchFile, setLocalPatchFile] = useState<File | null>(null);
  const [localPatchDragging, setLocalPatchDragging] = useState(false);

  // User ROM file
  const [romFile, setRomFile] = useState<File | null>(null);
  const [romBytes, setRomBytes] = useState<Uint8Array | null>(null);
  const [romCrc, setRomCrc] = useState<string>('');
  const [romHasHeader, setRomHasHeader] = useState(false);
  const [romDragging, setRomDragging] = useState(false);
  const [autoStripHeader, setAutoStripHeader] = useState(true);
  const [customOutputName, setCustomOutputName] = useState('');

  // Execution / logs / output
  const [processing, setProcessing] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 1,
      text: 'Nada é enviado para a internet: o patch é baixado do repositório e aplicado 100% dentro do seu navegador.',
      level: 'info',
    },
  ]);
  const [resultDownload, setResultDownload] = useState<{
    url: string;
    fileName: string;
    size: number;
    crc32: string;
  } | null>(null);

  const logIdRef = useRef(2);
  const previousBlobUrlRef = useRef<string | null>(null);

  const pushLog = (text: string, level: LogEntry['level'] = 'info') => {
    setLogs((prev) => [...prev, { id: logIdRef.current++, text, level }]);
  };

  useEffect(() => {
    return () => {
      if (previousBlobUrlRef.current) {
        URL.revokeObjectURL(previousBlobUrlRef.current);
      }
    };
  }, []);

  // Select default project when list loads if none specified
  useEffect(() => {
    const queryProj = searchParams.get('projeto');
    if (queryProj && availableProjects.some((p) => p.id === queryProj)) {
      setSelectedProjectId(queryProj);
      return;
    }
    if (!selectedProjectId && availableProjects.length > 0) {
      setSelectedProjectId(availableProjects[0].id);
    }
  }, [availableProjects, searchParams, selectedProjectId]);

  // Fetch patches from selected GitHub project
  useEffect(() => {
    if (patchSourceMode !== 'portal' || !selectedProject) {
      setRepoPatches([]);
      setSelectedRepoPatchPath('');
      return;
    }

    let cancelled = false;
    setLoadingPatches(true);
    setPatchDiscoveryError(null);
    setRepoPatches([]);
    setSelectedRepoPatchPath('');

    const token = adminSession?.mode === 'github' ? adminSession.token : undefined;

    fetchRepoPatchFiles(
      selectedProject.repoOwner,
      selectedProject.repoName,
      token,
    )
      .then(({ patches }) => {
        if (cancelled) return;
        setRepoPatches(patches);
        if (patches.length > 0) {
          const preferred = selectedProject.patchFilePath
            ? patches.find(
                (p) =>
                  p.path.toLowerCase() ===
                    selectedProject.patchFilePath?.toLowerCase() ||
                  p.name.toLowerCase() ===
                    selectedProject.patchFilePath?.toLowerCase(),
              )
            : undefined;
          const firstDirect = patches.find((p) => p.source === 'repo');
          setSelectedRepoPatchPath(
            (preferred || firstDirect || patches[0]).path,
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPatchDiscoveryError(
            err instanceof Error
              ? err.message
              : 'Erro ao buscar patches do repositório.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPatches(false);
      });

    return () => {
      cancelled = true;
    };
  }, [patchSourceMode, selectedProject, adminSession]);

  // Auto-populate suggested output name when project or ROM changes
  useEffect(() => {
    if (!romFile) return;
    const baseOutput = buildPatchedFileName({
      romFileName: romFile.name,
      customOutputName:
        patchSourceMode === 'portal' ? selectedProject?.patchOutputName : undefined,
      strippedSnesHeader: autoStripHeader && romHasHeader,
    });
    setCustomOutputName(baseOutput);
  }, [romFile, romHasHeader, autoStripHeader, patchSourceMode, selectedProject]);

  const selectedRepoPatch = useMemo(
    () => repoPatches.find((p) => p.path === selectedRepoPatchPath) ?? null,
    [repoPatches, selectedRepoPatchPath],
  );

  const handleSelectRomFile = async (file: File) => {
    setRomFile(file);
    setResultDownload(null);
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const hasHdr = hasSnesCopierHeader(bytes);
    const computedCrc = hex8(crc32(bytes));
    setRomBytes(bytes);
    setRomHasHeader(hasHdr);
    setRomCrc(computedCrc);
    setLogs([
      {
        id: logIdRef.current++,
        text: `ROM carregada: ${file.name} (${bytes.length.toLocaleString('pt-BR')} bytes, CRC32 ${computedCrc})`,
        level: 'info',
      },
      ...(hasHdr
        ? [
            {
              id: logIdRef.current++,
              text: 'Cabeçalho de copiadora de 512 bytes detectado (.smc). Será removido automaticamente se o patch esperar ROM sem cabeçalho.',
              level: 'warn' as const,
            },
          ]
        : []),
    ]);
  };

  const handleApplyPatch = async () => {
    if (!romFile || !romBytes) return;

    if (patchSourceMode === 'portal') {
      if (!selectedRepoPatch) return;
      if (selectedRepoPatch.source === 'release') {
        pushLog(
          'Este arquivo está hospedado apenas em Release do GitHub (que bloqueia download direto via navegador). Baixe o arquivo acima e selecione "Arquivo de Patch do meu PC".',
          'err',
        );
        return;
      }
    } else if (!localPatchFile) {
      return;
    }

    setProcessing(true);
    setDownloadProgress(null);
    setResultDownload(null);

    if (previousBlobUrlRef.current) {
      URL.revokeObjectURL(previousBlobUrlRef.current);
      previousBlobUrlRef.current = null;
    }

    try {
      let patchBytes: Uint8Array;
      let patchName: string;

      if (patchSourceMode === 'portal' && selectedRepoPatch) {
        patchName = selectedRepoPatch.name;
        pushLog(
          `Baixando patch "${patchName}" direto de ${selectedProject?.repoOwner}/${selectedProject?.repoName}...`,
          'info',
        );
        patchBytes = await downloadBinaryWithProgress(
          selectedRepoPatch.downloadUrl,
          (loaded, total) => {
            if (total > 0) {
              setDownloadProgress(Math.round((loaded / total) * 100));
            }
          },
        );
        setDownloadProgress(100);
        pushLog(
          `Patch baixado (${patchBytes.length.toLocaleString('pt-BR')} bytes). Aplicando na ROM...`,
          'ok',
        );
      } else if (localPatchFile) {
        patchName = localPatchFile.name;
        pushLog(`Lendo patch local: ${patchName}...`, 'info');
        patchBytes = new Uint8Array(await localPatchFile.arrayBuffer());
      } else {
        throw new Error('Selecione um arquivo de patch válido.');
      }

      const applied = await applyPatchToRom({
        patchBytes,
        patchFileName: patchName,
        romBytes,
        autoStripSnesHeader: autoStripHeader,
      });

      if (applied.strippedHeader) {
        pushLog(
          'Cabeçalho de copiadora de 512 bytes removido antes da aplicação do patch.',
          'warn',
        );
      }

      pushLog(
        `ROM original conferida: CRC32 ${applied.sourceCrc}`,
        'ok',
      );
      pushLog(
        `Patch ${applied.format.toUpperCase()} aplicado com sucesso: ${applied.output.length.toLocaleString('pt-BR')} bytes, CRC32 ${applied.targetCrc}`,
        'ok',
      );

      const finalFileName = buildPatchedFileName({
        romFileName: romFile.name,
        customOutputName: customOutputName.trim() || undefined,
        suggestedAppHeaderName: applied.suggestedFilename,
        strippedSnesHeader: applied.strippedHeader,
      });

      const blobCopy = new Uint8Array(applied.output.length);
      blobCopy.set(applied.output);
      const blob = new Blob([blobCopy], {
        type: 'application/octet-stream',
      });
      const blobUrl = URL.createObjectURL(blob);
      previousBlobUrlRef.current = blobUrl;

      setResultDownload({
        url: blobUrl,
        fileName: finalFileName,
        size: applied.output.length,
        crc32: applied.targetCrc,
      });

      pushLog(
        `Pronto! Arquivo traduzido gerado como "${finalFileName}".`,
        'ok',
      );

      // Dispara o download automático
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = finalFileName;
      anchor.click();
    } catch (err) {
      pushLog(
        err instanceof Error
          ? err.message
          : 'Erro inesperado ao aplicar o patch.',
        'err',
      );
    } finally {
      setProcessing(false);
    }
  };

  const canRunPatch =
    Boolean(romBytes) &&
    !processing &&
    (patchSourceMode === 'local'
      ? Boolean(localPatchFile)
      : Boolean(selectedRepoPatch && selectedRepoPatch.source === 'repo'));

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="mb-8">
        <span className="font-mono-code text-xs font-semibold tracking-widest text-[#00f0ff] uppercase">
          // PATCHER ONLINE 100% NO NAVEGADOR (.BPS • .XDELTA • .IPS • .UPS)
        </span>
        <h1 className="mt-1 flex items-center gap-3 font-display text-3xl font-black text-white sm:text-4xl">
          <Wrench className="h-8 w-8 text-[#ff2a85]" />
          Aplicar Patch de Tradução
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
          Escolha uma tradução direto dos repositórios do portal (ou um patch do seu computador), envie sua ROM original e baixe o jogo já traduzido e renomeado.{' '}
          <strong className="text-[#39ff14]">
            Sua ROM nunca sai do seu computador.
          </strong>
        </p>
      </div>

      <div className="space-y-6">
        {/* PASSO 1: ESCOLHER PATCH */}
        <section className="cyber-panel rounded-2xl p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#00f0ff] bg-[#00f0ff]/15 font-mono-code text-xs text-[#00f0ff]">
                1
              </span>
              Selecionar Tradução / Patch
            </h2>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPatchSourceMode('portal')}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 font-display text-xs font-bold uppercase transition ${
                  patchSourceMode === 'portal'
                    ? 'border-[#00f0ff] bg-[#00f0ff]/20 text-[#00f0ff]'
                    : 'border-slate-700 bg-[#07060f] text-slate-400 hover:border-[#00f0ff]/50'
                }`}
              >
                Repositórios do Site
              </button>
              <button
                type="button"
                onClick={() => setPatchSourceMode('local')}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 font-display text-xs font-bold uppercase transition ${
                  patchSourceMode === 'local'
                    ? 'border-[#ff2a85] bg-[#ff2a85]/20 text-[#ff8dc0]'
                    : 'border-slate-700 bg-[#07060f] text-slate-400 hover:border-[#ff2a85]/50'
                }`}
              >
                Arquivo Patch do PC
              </button>
            </div>
          </div>

          {patchSourceMode === 'portal' ? (
            <div className="mt-5 space-y-4">
              {availableProjects.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Nenhum projeto do GitHub cadastrado no portal ainda. Use a aba{' '}
                  <strong>Arquivo Patch do PC</strong>.
                </p>
              ) : (
                <>
                  <div>
                    <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
                      Jogo / Projeto do Portal
                    </label>
                    <select
                      value={selectedProjectId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSelectedProjectId(nextId);
                        setSearchParams(nextId ? { projeto: nextId } : {});
                        setResultDownload(null);
                      }}
                      className="w-full rounded-xl border border-[#00f0ff]/40 bg-[#07060f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00f0ff]"
                    >
                      {availableProjects.map((proj) => (
                        <option key={proj.id} value={proj.id}>
                          {proj.displayName} ({proj.platform}) — {proj.repoOwner}/{proj.repoName}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedProject && (
                    <div className="rounded-xl border border-slate-800 bg-[#07060f]/80 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2 font-mono-code text-xs text-slate-300">
                          <FolderGit2 className="h-4 w-4 text-[#00f0ff]" />
                          Patches encontrados em{' '}
                          <strong className="text-white">
                            {selectedProject.repoOwner}/{selectedProject.repoName}
                          </strong>
                        </span>
                        <Link
                          to={`/projeto/${selectedProject.id}`}
                          className="font-mono-code text-xs text-[#00f0ff] underline hover:text-white"
                        >
                          Ver página e README do jogo →
                        </Link>
                      </div>

                      {loadingPatches ? (
                        <div className="mt-4 flex items-center gap-2 text-xs text-[#00f0ff]">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Buscando arquivos .bps, .xdelta, .ips e .ups no repositório...
                        </div>
                      ) : patchDiscoveryError ? (
                        <p className="mt-3 text-xs text-[#ff8dc0]">
                          {patchDiscoveryError}
                        </p>
                      ) : repoPatches.length === 0 ? (
                        <p className="mt-3 text-xs text-slate-400">
                          Nenhum arquivo solto (.bps / .xdelta / .ips / .ups) encontrado na raiz ou releases deste repositório. Caso o patch esteja compactado em .zip, baixe na{' '}
                          <Link
                            to={`/projeto/${selectedProject.id}`}
                            className="text-[#00f0ff] underline"
                          >
                            página do projeto
                          </Link>{' '}
                          e use <strong>Arquivo Patch do PC</strong>.
                        </p>
                      ) : (
                        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                          {repoPatches.map((patch) => {
                            const selected = selectedRepoPatchPath === patch.path;
                            const isDirect = patch.source === 'repo';
                            return (
                              <button
                                key={patch.path}
                                type="button"
                                onClick={() => setSelectedRepoPatchPath(patch.path)}
                                className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 text-left transition ${
                                  selected
                                    ? 'border-[#00f0ff] bg-[#00f0ff]/12 shadow-[0_0_14px_rgba(0,240,255,0.2)]'
                                    : 'border-slate-800 bg-[#0d0a1f]/70 hover:border-[#00f0ff]/45'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-mono-code text-xs font-bold text-white">
                                    {patch.name}
                                  </p>
                                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono-code text-[10px]">
                                    <span className="rounded border border-[#ff2a85]/50 bg-[#ff2a85]/15 px-1.5 py-0.5 text-[#ff8dc0] uppercase">
                                      .{patch.format}
                                    </span>
                                    {patch.size > 0 && (
                                      <span className="text-slate-400">
                                        {formatBytes(patch.size)}
                                      </span>
                                    )}
                                    <span
                                      className={
                                        isDirect ? 'text-[#39ff14]' : 'text-[#ffe600]'
                                      }
                                    >
                                      {isDirect
                                        ? 'Aplicação direta'
                                        : `Release ${patch.releaseTag ?? ''}`}
                                    </span>
                                  </div>
                                </div>
                                {selected && (
                                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00f0ff]" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {selectedRepoPatch?.source === 'release' && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ffe600]/45 bg-[#ffe600]/10 p-3 text-xs text-[#ffe600]">
                          <span className="flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            Este arquivo está apenas nas Releases do GitHub (download direto bloqueado por CORS do navegador). Baixe o patch e carregue em "Arquivo Patch do PC".
                          </span>
                          <div className="flex items-center gap-2">
                            <a
                              href={selectedRepoPatch.downloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#ffe600]/60 bg-[#07060f] px-3 py-1.5 font-display text-[11px] font-bold text-[#ffe600] uppercase hover:text-white"
                            >
                              Baixar Patch
                              <ExternalLink className="h-3 w-3" />
                            </a>
                            <button
                              type="button"
                              onClick={() => setPatchSourceMode('local')}
                              className="cursor-pointer rounded-lg border border-[#00f0ff]/60 bg-[#00f0ff]/15 px-3 py-1.5 font-display text-[11px] font-bold text-[#00f0ff] uppercase"
                            >
                              Carregar do PC
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <label
              onDragEnter={(e) => {
                e.preventDefault();
                setLocalPatchDragging(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setLocalPatchDragging(true);
              }}
              onDragLeave={() => setLocalPatchDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setLocalPatchDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) setLocalPatchFile(file);
              }}
              className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-7 text-center transition ${
                localPatchDragging
                  ? 'border-[#ff2a85] bg-[#ff2a85]/10'
                  : 'border-slate-700 bg-[#07060f]/80 hover:border-[#ff2a85]/60'
              }`}
            >
              <input
                type="file"
                accept=".bps,.xdelta,.xdelta3,.vcdiff,.ips,.ups"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setLocalPatchFile(f);
                }}
                className="hidden"
              />
              <FileArchive className="h-8 w-8 text-[#ff2a85]" />
              <p className="mt-2 font-display text-sm font-bold text-white">
                {localPatchFile
                  ? localPatchFile.name
                  : 'Solte aqui seu arquivo de patch (.bps, .xdelta, .ips, .ups)'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {localPatchFile
                  ? formatBytes(localPatchFile.size)
                  : 'ou clique para escolher no seu computador'}
              </p>
            </label>
          )}
        </section>

        {/* PASSO 2: ENVIAR ROM ORIGINAL */}
        <section className="cyber-panel rounded-2xl p-6">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-white uppercase">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#ff2a85] bg-[#ff2a85]/15 font-mono-code text-xs text-[#ff8dc0]">
              2
            </span>
            Enviar Arquivo Original do Jogo (ROM / ISO)
          </h2>

          <label
            onDragEnter={(e) => {
              e.preventDefault();
              setRomDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setRomDragging(true);
            }}
            onDragLeave={() => setRomDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setRomDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleSelectRomFile(file);
            }}
            className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
              romDragging
                ? 'border-[#00f0ff] bg-[#00f0ff]/12 shadow-[0_0_24px_rgba(0,240,255,0.2)]'
                : 'border-[#00f0ff]/40 bg-[#07060f]/90 hover:border-[#00f0ff]'
            }`}
          >
            <input
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleSelectRomFile(file);
              }}
              className="hidden"
            />
            <Upload className="h-9 w-9 text-[#00f0ff]" />
            <p className="mt-3 font-display text-base font-bold text-white">
              {romFile
                ? romFile.name
                : 'Solte aqui sua ROM / ISO original (.sfc, .smc, .nds, .gba, .iso, .bin...)'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {romFile
                ? `${romBytes?.length.toLocaleString('pt-BR')} bytes • CRC32: ${romCrc}`
                : 'ou clique para selecionar o arquivo no seu computador'}
            </p>
          </label>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
                Nome do arquivo traduzido ao baixar
              </label>
              <input
                type="text"
                value={customOutputName}
                onChange={(e) => setCustomOutputName(e.target.value)}
                placeholder="Ex.: Jogo_Traduzido_PT-BR.nds"
                className="w-full rounded-xl border border-slate-700 bg-[#07060f] px-3.5 py-2.5 font-mono-code text-xs text-white outline-none focus:border-[#00f0ff]"
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={autoStripHeader}
                  onChange={(e) => setAutoStripHeader(e.target.checked)}
                  className="h-4 w-4 accent-[#00f0ff]"
                />
                <span>
                  Remover cabeçalho de copiadora de 512 bytes automaticamente (SNES{' '}
                  <code className="text-[#00f0ff]">.smc</code> → <code className="text-[#39ff14]">.sfc</code>)
                </span>
              </label>
            </div>
          </div>
        </section>

        {/* PASSO 3: APLICAR & DOWNLOAD */}
        <section className="cyber-panel rounded-2xl p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 text-xs text-slate-300">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#39ff14]" />
              <span>
                Processamento local via JavaScript + WebAssembly com verificação CRC32.
              </span>
            </div>

            <button
              type="button"
              disabled={!canRunPatch}
              onClick={() => void handleApplyPatch()}
              className="neon-btn-pink inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-display text-xs font-bold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              {processing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Cpu className="h-4 w-4" />
              )}
              {processing
                ? 'Aplicando Patch...'
                : 'Aplicar Patch e Gerar Download'}
            </button>
          </div>

          {downloadProgress !== null && processing && (
            <div className="mt-4">
              <div className="mb-1 flex justify-between font-mono-code text-[11px] text-[#00f0ff]">
                <span>Baixando patch do GitHub...</span>
                <span>{downloadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] to-[#ff2a85] transition-all"
                  style={{ width: `${downloadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Console Log estilo Patcher.html */}
          <div className="mt-5 rounded-xl border border-slate-800 bg-[#05040b] p-4 font-mono-code text-xs">
            <div className="mb-2 flex items-center gap-2 border-b border-slate-800 pb-2 text-[11px] text-slate-400 uppercase">
              <Terminal className="h-3.5 w-3.5 text-[#00f0ff]" />
              Log do Patcher
            </div>
            <div className="space-y-1.5">
              {logs.map((entry) => (
                <p
                  key={entry.id}
                  className={
                    entry.level === 'ok'
                      ? 'text-[#39ff14]'
                      : entry.level === 'err'
                        ? 'font-semibold text-[#ff2a85]'
                        : entry.level === 'warn'
                          ? 'text-[#ffe600]'
                          : 'text-slate-300'
                  }
                >
                  &gt; {entry.text}
                </p>
              ))}
            </div>
          </div>

          {/* Card de Download Final */}
          {resultDownload && (
            <div className="mt-5 flex flex-col gap-4 rounded-xl border border-[#39ff14]/60 bg-[#39ff14]/10 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="flex items-center gap-2 font-display text-sm font-bold text-[#39ff14]">
                  <Gamepad2 className="h-5 w-5" />
                  Tradução aplicada com sucesso!
                </p>
                <p className="mt-1 font-mono-code text-xs text-slate-200">
                  {resultDownload.fileName} • {formatBytes(resultDownload.size)} • CRC32:{' '}
                  {resultDownload.crc32}
                </p>
              </div>

              <a
                href={resultDownload.url}
                download={resultDownload.fileName}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#39ff14] bg-[#39ff14]/20 px-5 py-3 font-display text-xs font-bold text-white uppercase shadow-[0_0_20px_rgba(57,255,20,0.3)] transition hover:bg-[#39ff14]/35"
              >
                <Download className="h-4 w-4 text-[#39ff14]" />
                Baixar {resultDownload.fileName}
              </a>
            </div>
          )}

          <p className="mt-4 flex items-center gap-2 font-mono-code text-[11px] text-slate-500">
            <HardDrive className="h-3.5 w-3.5 shrink-0" />
            Suporta arquivos .bps, .xdelta, .xdelta3, .vcdiff, .ips e .ups. Para ISOs muito grandes (+1 GB), recomendamos usar um aplicador desktop como DeltaPatcher ou Flips.
          </p>
        </section>
      </div>
    </main>
  );
};
