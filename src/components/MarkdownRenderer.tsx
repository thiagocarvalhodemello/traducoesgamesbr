import React, { useMemo } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

interface MarkdownRendererProps {
  markdown: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ markdown }) => {
  const safeHtml = useMemo(() => {
    const rawHtml = marked.parse(markdown, { async: false }) as string;
    const clean = DOMPurify.sanitize(rawHtml, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ['target', 'rel'],
    });
    // Garante abertura segura de links externos em nova aba
    return clean.replace(/<a\s+href=/gi, '<a target="_blank" rel="noopener noreferrer" href=');
  }, [markdown]);

  return (
    <div
      className="cyber-markdown"
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};
