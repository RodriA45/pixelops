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
    <div className="my-3 overflow-hidden rounded-lg border border-slate-700/80 bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs text-slate-400">
        <span className="font-mono uppercase tracking-wider">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? t(locale, 'inspector.copied') : t(locale, 'inspector.copyCode')}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed text-slate-100">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownView({ content, locale }: MarkdownViewProps) {
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-3 text-base font-bold text-white">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-3 border-b border-slate-800 pb-1 text-sm font-bold text-amber-300">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-2.5 text-sm font-semibold text-sky-300">{children}</h3>
          ),
          p: ({ children }) => <p className="text-slate-200">{children}</p>,
          ul: ({ children }) => <ul className="list-disc space-y-1 pl-5 text-slate-200">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5 text-slate-200">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-amber-400/80 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 rounded-r">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-lg border border-slate-700/80">
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-slate-800/80 text-slate-200">{children}</thead>,
          th: ({ children }) => <th className="border-b border-slate-700 px-2.5 py-1.5 font-semibold">{children}</th>,
          td: ({ children }) => <td className="border-b border-slate-800 px-2.5 py-1.5 text-slate-300">{children}</td>,
          code: ({ className, children }) => {
            const match = /language-(\w+)/.exec(className || '');
            const text = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || text.includes('\n');
            if (isBlock) {
              return <CodeBlock code={text} language={match?.[1]} locale={locale} />;
            }
            return (
              <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-emerald-300">
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
