'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';
import type { Locale } from '@/lib/types';
import { t } from '@/lib/i18n';

interface MarkdownViewProps {
  content: string;
  locale: Locale;
}

function CodeBlock({
  code,
  language,
  locale,
}: {
  code: string;
  language?: string;
  locale: Locale;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="my-3 overflow-hidden rounded-xl border"
      style={{ backgroundColor: 'var(--code-bg)', borderColor: 'var(--border)' }}
    >
      <div
        className="flex items-center justify-between border-b px-3 py-1.5 text-[11px]"
        style={{
          backgroundColor: 'var(--code-bar)',
          borderColor: 'rgba(148,163,184,0.14)',
          color: '#94a3b8',
        }}
      >
        <span className="font-mono font-medium uppercase tracking-wider">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? t(locale, 'inspector.copied') : t(locale, 'inspector.copyCode')}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-xs leading-relaxed" style={{ color: 'var(--code-text)' }}>
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownView({ content, locale }: MarkdownViewProps) {
  return (
    <div className="space-y-2.5 text-sm leading-relaxed" style={{ color: 'var(--text-2)' }}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-3 text-base font-bold tracking-tight" style={{ color: 'var(--text)' }}>
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2
              className="mt-3.5 border-b pb-1.5 text-sm font-bold"
              style={{ color: 'var(--text)', borderColor: 'var(--border)' }}
            >
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-2.5 text-sm font-semibold" style={{ color: 'var(--accent)' }}>
              {children}
            </h3>
          ),
          p: ({ children }) => <p>{children}</p>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline underline-offset-2"
              style={{ color: 'var(--accent)' }}
            >
              {children}
            </a>
          ),
          ul: ({ children }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote
              className="rounded-r-lg border-l-2 px-3.5 py-2 text-xs"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--text)',
              }}
            >
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-2.5 overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead style={{ backgroundColor: 'var(--surface-2)', color: 'var(--text)' }}>
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="border-b px-3 py-2 font-semibold" style={{ borderColor: 'var(--border)' }}>
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b px-3 py-2" style={{ borderColor: 'var(--border)' }}>
              {children}
            </td>
          ),
          pre: ({ children }) => {
            const child = React.Children.only(children) as React.ReactElement<{
              className?: string;
              children?: React.ReactNode;
            }>;
            const className = child?.props?.className ?? '';
            const match = /language-([^\s]+)/.exec(className);
            const codeText = String(child?.props?.children ?? '').replace(/\n$/, '');
            return <CodeBlock code={codeText} language={match?.[1]} locale={locale} />;
          },
          code: ({ children }) => (
            <code
              className="rounded-md px-1.5 py-0.5 font-mono text-[12px]"
              style={{ backgroundColor: 'var(--surface-2)', color: 'var(--text)' }}
            >
              {children}
            </code>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
