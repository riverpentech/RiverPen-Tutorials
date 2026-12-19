import { BadRequestException } from '@nestjs/common';

import { normalizeLessonContent } from './lesson-content.js';

describe('normalizeLessonContent', () => {
  it('returns null for empty content', () => {
    expect(normalizeLessonContent(null)).toBeNull();
    expect(normalizeLessonContent(undefined)).toBeNull();
    expect(normalizeLessonContent('   ')).toBeNull();
  });

  it('upgrades plain text to a document', () => {
    const stored = normalizeLessonContent('Hello **world**\nsecond line');
    const doc = JSON.parse(stored as string);
    expect(doc.type).toBe('doc');
    expect(doc.content[0].type).toBe('paragraph');
    expect(doc.content[0].content.map((n: { text?: string }) => n.text).join('')).toBe(
      'Hello **world**second line',
    );
  });

  it('rejects JSON that is not a document', () => {
    expect(() => normalizeLessonContent('{"foo":1}')).toThrow(BadRequestException);
    expect(() => normalizeLessonContent('[1,2,3]')).toThrow(BadRequestException);
  });

  it('round-trips a valid document', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Title' }],
        },
        {
          type: 'callout',
          attrs: { kind: 'warning', title: 'Careful' },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Watch out' }],
            },
          ],
        },
      ],
    };
    const result = normalizeLessonContent(JSON.stringify(doc));
    expect(result).not.toBeNull();
    expect(JSON.parse(result as string)).toEqual(doc);
  });

  it('strips unknown node types and keeps their text', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'script', content: [{ type: 'text', text: 'x' }] },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'safe' }],
        },
      ],
    };
    const result = JSON.parse(normalizeLessonContent(JSON.stringify(doc)) as string);
    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe('paragraph');
  });

  it('drops unsafe links but keeps safe ones', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'click',
              marks: [
                { type: 'link', attrs: { href: 'javascript:alert(1)' } },
                { type: 'bold' },
              ],
            },
            {
              type: 'text',
              text: 'here',
              marks: [{ type: 'link', attrs: { href: 'https://example.com' } }],
            },
          ],
        },
      ],
    };
    const result = JSON.parse(normalizeLessonContent(JSON.stringify(doc)) as string);
    const [bad, good] = result.content[0].content;
    expect(bad.marks).toEqual([{ type: 'bold' }]);
    expect(good.marks[0].attrs.href).toBe('https://example.com');
    expect(good.marks[0].attrs.rel).toBe('noopener noreferrer');
  });

  it('clamps heading levels and drops empty math blocks', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 9 },
          content: [{ type: 'text', text: 'H' }],
        },
        { type: 'mathBlock', attrs: { latex: '' } },
        { type: 'mathBlock', attrs: { latex: 'E=mc^2' } },
      ],
    };
    const result = JSON.parse(normalizeLessonContent(JSON.stringify(doc)) as string);
    expect(result.content[0].attrs.level).toBe(6);
    expect(result.content).toHaveLength(2);
    expect(result.content[1].attrs.latex).toBe('E=mc^2');
  });

  it('keeps https images and drops unsafe image sources', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'image', attrs: { src: 'https://example.com/a.png', alt: 'A' } },
        { type: 'image', attrs: { src: 'javascript:alert(1)' } },
      ],
    };
    const result = JSON.parse(normalizeLessonContent(JSON.stringify(doc)) as string);
    expect(result.content).toHaveLength(1);
    expect(result.content[0].attrs.src).toBe('https://example.com/a.png');
  });

  it('rejects oversized content', () => {
    expect(() => normalizeLessonContent('x'.repeat(400_001))).toThrow(
      BadRequestException,
    );
  });

  it('sanitizes documents containing only unknown nodes to an empty doc', () => {
    const doc = { type: 'doc', content: [{ type: 'unknown' }] };
    const result = normalizeLessonContent(JSON.stringify(doc));
    expect(JSON.parse(result as string).content).toEqual([]);
  });
});
