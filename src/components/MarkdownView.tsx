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
    <div className="my-3 overflow-hidden border-2 border-[#2A211B] bg-[#231D19] shadow-[2px_2px_0_#2A211B]">
      <div className="flex items-center justify-between border-b border-[#3E332C] bg-[#2F2722] px-3 py-1.5 text-[11px] text-[#C8B9A6]">
        <span className="font-mono font-semibold uppercase tracking-wider">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 border border-[#54463C] bg-[#3A3029] px-2 py-0.5 font-mono text-[11px] text-[#F5EFE2] transition hover:bg-[#4A3D34]"
        >
          {copied ? (
            <Check className="h-3 w-3 text-[#7FD1A8]" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
          <span>{copied ? t(locale, 'inspector.copied') : t(locale, 'inspector.copyCode')}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed text-[#F5EFE2]">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownView({ content, locale }: MarkdownViewProps) {
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[#2A211B]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-3 text-base font-extrabold tracking-tight text-[#1F1A17]">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-3.5 border-b border-[#D7CCB8] pb-1 text-sm font-extrabold text-[#1F1A17]">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-2.5 text-sm font-bold text-[#C84322]">{children}</h3>
          ),
          p: ({ children }) => <p className="text-[#2A211B]">{children}</p>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#C84322] underline decoration-[#E0532F]/50 underline-offset-2 hover:text-[#1F1A17]"
            >
              {children}
            </a>
          ),
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5 text-[#2A211B]">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5 text-[#2A211B]">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-[#E0532F] bg-[#FFF6D8] px-3 py-2 text-xs text-[#3A2E25]">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-2.5 overflow-x-auto border-2 border-[#2A211B]">
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#EDE5D4] text-[#1F1A17]">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="border-b-2 border-[#2A211B] px-2.5 py-1.5 font-bold">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border-b border-[#D7CCB8] bg-[#FBF8F1] px-2.5 py-1.5 text-[#2A211B]">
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
            <code className="border border-[#D7CCB8] bg-[#EDE5D4] px-1.5 py-0.5 font-mono text-[12px] font-medium text-[#8C2D19]">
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
