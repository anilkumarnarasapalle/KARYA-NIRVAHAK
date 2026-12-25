'use client';

import { useEffect, useRef } from 'react';
import { translatePhrase } from '@/i18n/translations';
import { LanguageCode } from '@/types';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE']);

export function AutoTranslator({ language }: { language: LanguageCode }) {
  const originalTextMap = useRef(new WeakMap<Text, string>());
  const originalPlaceholderMap = useRef(new WeakMap<Element, string>());
  const translatingRef = useRef(false);

  useEffect(() => {
    document.documentElement.lang = language;
    const textMap = originalTextMap.current;
    const placeholderMap = originalPlaceholderMap.current;

    const applyTranslation = (root: Node) => {
      if (translatingRef.current) return;
      translatingRef.current = true;
      try {
        // 1. Walk Text nodes
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const nodes: Text[] = [];
        let curr = walker.nextNode();
        while (curr) {
          nodes.push(curr as Text);
          curr = walker.nextNode();
        }

        for (const textNode of nodes) {
          const parent = textNode.parentElement;
          if (!parent || SKIP_TAGS.has(parent.tagName) || parent.closest('[data-no-translate="true"]')) {
            continue;
          }
          const currentVal = textNode.nodeValue || '';
          if (!currentVal.trim()) continue;

          if (!textMap.has(textNode)) {
            textMap.set(textNode, currentVal);
          } else if (language === 'en') {
            const orig = textMap.get(textNode)!;
            if (currentVal !== orig) textNode.nodeValue = orig;
            continue;
          }

          const baseEnglish = textMap.get(textNode) || currentVal;
          const translated = translatePhrase(baseEnglish, language);
          if (translated !== currentVal) {
            textNode.nodeValue = translated;
          }
        }

        // 2. Translate input/textarea placeholders
        const rootEl = root instanceof Element ? root : document.body;
        if (rootEl) {
          const inputs = rootEl.querySelectorAll('input[placeholder], textarea[placeholder]');
          inputs.forEach((el) => {
            if (el.closest('[data-no-translate="true"]')) return;
            const currentPh = el.getAttribute('placeholder') || '';
            if (!placeholderMap.has(el)) {
              placeholderMap.set(el, currentPh);
            }
            const origPh = placeholderMap.get(el) || currentPh;
            const nextPh = language === 'en' ? origPh : translatePhrase(origPh, language);
            if (nextPh !== currentPh) {
              el.setAttribute('placeholder', nextPh);
            }
          });
        }
      } finally {
        translatingRef.current = false;
      }
    };

    applyTranslation(document.body);

    const observer = new MutationObserver((mutations) => {
      if (translatingRef.current || language === 'en') return;
      for (const m of mutations) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((n) => {
            if (n.nodeType === Node.ELEMENT_NODE || n.nodeType === Node.TEXT_NODE) {
              applyTranslation(n);
            }
          });
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, [language]);

  return null;
}
