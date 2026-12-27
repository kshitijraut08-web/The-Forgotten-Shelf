/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  BOOKS,
  COLLECTION_YEAR_RANGE,
  DEFAULT_BOOK_ID,
  FILTER_OPTIONS,
  SHEETS,
  type BookItem,
  type FilterKey,
} from './archive/books';
import { DetailCoverSvg, getShelfPlateStyle } from './archive/CoverArt';
import { ShelfMotionEngine } from './archive/engine';

function getCopyCount(len: number): number {
  if (len >= 12) return 3; // 20 books × 3 copies = 60 total rendered book instances
  if (len >= 6) return 5;
  return 7;
}

export default function App() {
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [activeBook, setActiveBook] = useState<BookItem>(
    () => BOOKS.find((b) => b.id === DEFAULT_BOOK_ID) ?? BOOKS[2],
  );
  const [detailBook, setDetailBook] = useState<BookItem>(
    () => BOOKS.find((b) => b.id === DEFAULT_BOOK_ID) ?? BOOKS[2],
  );
  const [detailOpen, setDetailOpen] = useState(false);
  const [showStudyNotes, setShowStudyNotes] = useState(false);
  const [assetsReady, setAssetsReady] = useState(true);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const openBtnRef = useRef<HTMLButtonElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const cursorLabelRef = useRef<HTMLSpanElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const captionTitleRef = useRef<HTMLSpanElement | null>(null);
  const captionAuthorRef = useRef<HTMLSpanElement | null>(null);
  const captionMetaRef = useRef<HTMLSpanElement | null>(null);

  const filterIndicatorRef = useRef<HTMLSpanElement | null>(null);
  const filterBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const wrapperRefs = useRef<(HTMLDivElement | null)[]>([]);
  const innerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frontRefs = useRef<(HTMLDivElement | null)[]>([]);
  const spineRefs = useRef<(HTMLDivElement | null)[]>([]);

  const engineRef = useRef<ShelfMotionEngine | null>(null);

  const filteredBooks = useMemo(() => {
    if (filter === 'ALL') return BOOKS;
    return BOOKS.filter((b) => b.filterGroup === filter);
  }, [filter]);

  const copyCount = useMemo(() => getCopyCount(filteredBooks.length), [filteredBooks.length]);

  const virtualBooks = useMemo(() => {
    const out: { book: BookItem; copyIndex: number; bookIndex: number; virtualIndex: number }[] = [];
    for (let copy = 0; copy < copyCount; copy++) {
      for (let i = 0; i < filteredBooks.length; i++) {
        out.push({
          book: filteredBooks[i],
          copyIndex: copy,
          bookIndex: i,
          virtualIndex: copy * filteredBooks.length + i,
        });
      }
    }
    return out;
  }, [filteredBooks, copyCount]);

  // Preload all sprite sheets so covers render immediately with zero flash
  useEffect(() => {
    let cancelled = false;
    const urls = Object.values(SHEETS);
    let loaded = 0;
    let failed = 0;

    urls.forEach((url) => {
      const img = new Image();
      img.onload = () => {
        loaded += 1;
        if (!cancelled && loaded > 0) setAssetsReady(true);
      };
      img.onerror = () => {
        failed += 1;
        if (!cancelled && failed === urls.length) setAssetsReady(false);
      };
      img.src = url;
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Initialize motion engine once
  useEffect(() => {
    const engine = new ShelfMotionEngine(BOOKS, {
      onActiveBookChange: (book) => {
        setActiveBook(book);
      },
      onDetailOpenChange: (isOpen, book) => {
        setDetailOpen(isOpen);
        setDetailBook(book);
        if (!isOpen) {
          setShowStudyNotes(false);
        }
      },
      onOpenBookRequest: (book) => {
        setDetailBook(book);
        setShowStudyNotes(false);
        engine.openDetail(book);
      },
    });

    engineRef.current = engine;

    if (stageRef.current) {
      engine.mount({
        stage: stageRef.current,
        shadow: shadowRef.current,
        openBtn: openBtnRef.current,
        cursor: cursorRef.current,
        cursorLabel: cursorLabelRef.current,
        sheet: sheetRef.current,
        captionTitle: captionTitleRef.current,
        captionAuthor: captionAuthorRef.current,
        captionMeta: captionMetaRef.current,
        filterIndicator: filterIndicatorRef.current,
      });
    }

    // Position initial cobalt filter indicator after layout
    const raf = requestAnimationFrame(() => {
      const activeBtn = filterBtnRefs.current['ALL'];
      if (activeBtn) engine.animateFilterIndicator(activeBtn, true);
    });

    return () => {
      cancelAnimationFrame(raf);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Sync virtual book DOM nodes into engine whenever filter changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const nodes = virtualBooks
      .map((vb, idx) => {
        const wrapper = wrapperRefs.current[idx];
        const inner = innerRefs.current[idx];
        const frontFace = frontRefs.current[idx];
        const spineFace = spineRefs.current[idx];
        if (!wrapper || !inner || !frontFace || !spineFace) return null;
        return {
          wrapper,
          inner,
          frontFace,
          spineFace,
          bookIndex: vb.bookIndex,
          copyIndex: vb.copyIndex,
          virtualIndex: vb.virtualIndex,
        };
      })
      .filter((n): n is NonNullable<typeof n> => n !== null);

    // Keep current book if present in filtered list, else select first book in collection
    const preferredId = filteredBooks.some((b) => b.id === activeBook.id)
      ? activeBook.id
      : filteredBooks[0]?.id;

    const nextBook =
      filteredBooks.find((b) => b.id === preferredId) ?? filteredBooks[0] ?? BOOKS[0];
    setActiveBook(nextBook);

    // Sync caption text directly on filter reset
    if (captionTitleRef.current) captionTitleRef.current.textContent = nextBook.title;
    if (captionAuthorRef.current) captionAuthorRef.current.textContent = nextBook.author;
    if (captionMetaRef.current) {
      captionMetaRef.current.textContent = `${nextBook.year} / ${nextBook.genre}`;
    }

    engine.registerNodes(nodes, filteredBooks, preferredId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [virtualBooks]);

  // Focus management when detail sheet opens
  useEffect(() => {
    if (detailOpen) {
      const t = window.setTimeout(() => {
        closeBtnRef.current?.focus({ preventScroll: true });
      }, 120);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [detailOpen]);

  const handleFilterClick = useCallback((nextFilter: FilterKey) => {
    setFilter(nextFilter);
    const engine = engineRef.current;
    const btnEl = filterBtnRefs.current[nextFilter];
    if (engine) {
      engine.selectFilter(nextFilter, btnEl ?? null);
    }
  }, []);

  const handleOpenCurrent = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const current = engine.getCurrentBook() ?? activeBook;
    setDetailBook(current);
    setShowStudyNotes(false);
    engine.openDetail(current);
  }, [activeBook]);

  const handleCloseDetail = useCallback(() => {
    engineRef.current?.closeDetail();
  }, []);

  const handleInkCircleRef = useCallback((idx: number, el: SVGCircleElement | null) => {
    engineRef.current?.setInkCircle(idx, el);
  }, []);

  const onBtnEnter = useCallback(() => engineRef.current?.setCursorState('button'), []);
  const onBtnLeave = useCallback(() => engineRef.current?.setCursorState('default'), []);

  return (
    <div className="archive-root">
      {/* Subtle parchment edge vignette */}
      <div className="parchment-vignette" aria-hidden="true" />

      {/* Header */}
      <header className="archive-header">
        <div className="header-left">
          <span className="header-box-label">LIBRARY / COLLECTION</span>
        </div>

        <button
          type="button"
          className="brand-logo"
          aria-label="The Literary Archive — Return to default book"
          onClick={() => handleFilterClick('ALL')}
          onPointerEnter={onBtnEnter}
          onPointerLeave={onBtnLeave}
        >
          <span className="brand-logo-top">THE</span>
          <span className="brand-logo-main">LITERARY ARCHIVE</span>
        </button>

        <div className="header-right">
          <span>
            {BOOKS.length} BOOKS / {COLLECTION_YEAR_RANGE}
          </span>
        </div>
      </header>

      {/* Author Collection Filters */}
      <nav className="filter-nav" aria-label="Filter collection by author">
        <span className="filter-indicator" ref={filterIndicatorRef} aria-hidden="true" />
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            ref={(el) => {
              filterBtnRefs.current[opt.key] = el;
            }}
            type="button"
            className="filter-btn"
            aria-pressed={filter === opt.key}
            onClick={() => handleFilterClick(opt.key)}
            onPointerEnter={onBtnEnter}
            onPointerLeave={onBtnLeave}
          >
            {opt.label}
          </button>
        ))}
      </nav>

      {/* 3D Bookshelf Stage */}
      <main>
        <section
          className="shelf-section"
          aria-label="Interactive 3D bookshelf of philosophical classics"
        >
          <div className="shelf-plank-shadow" aria-hidden="true" />
          <div className="active-book-shadow" ref={shadowRef} aria-hidden="true" />

          <div className="shelf-stage" ref={stageRef}>
            {virtualBooks.map((vb, idx) => {
              const { book, virtualIndex } = vb;
              const isSelected = book.id === activeBook.id;
              const plateStyle = getShelfPlateStyle(book);
              const bookVars = {
                '--ws': `calc(var(--H) * ${book.spineRatio})`,
                '--d': 'calc(var(--H) * 0.527)',
              } as CSSProperties;

              return (
                <div
                  key={`${filter}-${virtualIndex}-${book.id}`}
                  className="book-3d"
                  style={bookVars}
                  ref={(el) => {
                    wrapperRefs.current[idx] = el;
                  }}
                >
                  <div
                    className="book-3d-inner"
                    ref={(el) => {
                      innerRefs.current[idx] = el;
                    }}
                  >
                    {/* SPINE */}
                    <div
                      className="book-face face-spine"
                      role="button"
                      tabIndex={-1}
                      aria-label={`Select ${book.title} by ${book.author} (${book.year})`}
                      ref={(el) => {
                        spineRefs.current[idx] = el;
                      }}
                      style={{
                        backgroundColor: book.palette.spineBg,
                        color: book.palette.spineInk,
                      }}
                      onClick={() => {
                        if (engineRef.current?.wasDrag()) return;
                        engineRef.current?.selectVirtualIndex(virtualIndex);
                      }}
                      onPointerEnter={() => {
                        engineRef.current?.setHoveredVirtualIndex(virtualIndex);
                        engineRef.current?.setCursorState('book');
                      }}
                      onPointerLeave={() => {
                        engineRef.current?.setHoveredVirtualIndex(-1);
                        engineRef.current?.setCursorState('default');
                      }}
                    >
                      <span className="spine-band-double" aria-hidden="true">
                        <span
                          className="spine-band"
                          style={{ backgroundColor: book.palette.spineAccent }}
                        />
                        <span
                          className="spine-band"
                          style={{ backgroundColor: book.palette.spineAccent }}
                        />
                      </span>
                      <span className="spine-author">{book.author.split(' ').slice(-1)[0]}</span>
                      <span className="spine-title">{book.title}</span>
                      <span className="spine-roman" style={{ color: book.palette.spineAccent }}>
                        {book.roman}
                      </span>
                      <span className="spine-band-double" aria-hidden="true">
                        <span
                          className="spine-band"
                          style={{ backgroundColor: book.palette.spineAccent }}
                        />
                      </span>
                    </div>

                    {/* FRONT COVER */}
                    <div
                      className="book-face face-front"
                      role="button"
                      tabIndex={-1}
                      aria-label={`Open details for ${book.title} by ${book.author}`}
                      ref={(el) => {
                        frontRefs.current[idx] = el;
                      }}
                      style={{
                        backgroundColor: book.palette.coverBg,
                        color: book.palette.coverInk,
                      }}
                      onClick={() => {
                        if (engineRef.current?.wasDrag()) return;
                        engineRef.current?.selectVirtualIndex(virtualIndex);
                      }}
                      onPointerEnter={() => {
                        engineRef.current?.setCursorState(isSelected ? 'active' : 'book');
                      }}
                      onPointerLeave={() => {
                        engineRef.current?.setCursorState('default');
                      }}
                    >
                      <div className="cover-hinge" aria-hidden="true" />
                      <div className="cover-wear" aria-hidden="true" />

                      <div className="cover-layout">
                        <div className="cover-header">
                          <span
                            className="cover-author"
                            style={{ color: book.palette.coverMuted }}
                          >
                            {book.author}
                          </span>
                          <span
                            className="cover-rule"
                            style={{ backgroundColor: book.palette.rule }}
                            aria-hidden="true"
                          />
                          <h2
                            className="cover-title"
                            style={{
                              color: book.palette.coverInk,
                              fontSize: `calc(var(--H) * ${(
                                (book.titleLines.length === 1 ? 0.068 : 0.056) *
                                (book.titleScale ?? 1)
                              ).toFixed(4)})`,
                            }}
                          >
                            {book.titleLines.map((line, lIdx) => (
                              <span key={lIdx} className="cover-title-line">
                                {line}
                              </span>
                            ))}
                          </h2>
                        </div>

                        <div
                          className="cover-plate-wrap"
                          style={{
                            borderColor: book.palette.rule,
                            backgroundColor: book.palette.spineBg,
                          }}
                        >
                          {assetsReady ? (
                            <div
                              className="cover-plate-art"
                              style={plateStyle}
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>

                        <div
                          className="cover-footer"
                          style={{
                            color: book.palette.coverMuted,
                            borderTop: `1px solid ${book.palette.rule}`,
                            marginTop: '4%',
                          }}
                        >
                          <span>NO. {book.roman}</span>
                          <span className="cover-colophon-mark" aria-hidden="true">
                            <span
                              className="cover-diamond"
                              style={{ borderColor: book.palette.coverAccent }}
                            />
                          </span>
                          <span>{book.year}</span>
                        </div>
                      </div>
                    </div>

                    {/* BACK COVER */}
                    <div
                      className="book-face face-back"
                      style={{
                        backgroundColor: book.palette.spineBg,
                        color: book.palette.spineAccent,
                      }}
                      aria-hidden="true"
                    >
                      <span
                        style={{
                          fontFamily: 'var(--display-serif)',
                          fontSize: 'calc(var(--H) * 0.05)',
                          letterSpacing: '0.18em',
                          opacity: 0.45,
                        }}
                      >
                        {book.roman}
                      </span>
                    </div>

                    {/* PAGE BLOCK FORE-EDGE */}
                    <div className="book-face face-pages" aria-hidden="true" />

                    {/* TOP & BOTTOM PAGE EDGES */}
                    <div className="book-face face-top" aria-hidden="true" />
                    <div className="book-face face-bottom" aria-hidden="true" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Cobalt Circular Open-Book Button */}
          <button
            ref={openBtnRef}
            type="button"
            className="open-book-btn"
            aria-label={`Open ${activeBook.title}`}
            onClick={handleOpenCurrent}
            onPointerEnter={onBtnEnter}
            onPointerLeave={onBtnLeave}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H12v16H4.5A2.5 2.5 0 0 0 2 21Z" />
              <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H12v16h7.5a2.5 2.5 0 0 1 2.5 2Z" />
            </svg>
          </button>
        </section>
      </main>

      {/* Selected Book Caption + Prev/Next Navigation */}
      <div className="caption-bar">
        <button
          type="button"
          className="nav-arrow-btn"
          aria-label="Previous book"
          onClick={() => engineRef.current?.step(-1)}
          onPointerEnter={onBtnEnter}
          onPointerLeave={onBtnLeave}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            aria-hidden="true"
          >
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </button>

        <div className="caption-stack">
          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {activeBook.title} by {activeBook.author}, {activeBook.year} — {activeBook.genre}
          </div>
          <div className="caption-mask caption-line-title" aria-hidden="true">
            <span className="caption-text caption-text-title" ref={captionTitleRef} />
          </div>
          <div className="caption-mask caption-line-author" aria-hidden="true">
            <span className="caption-text caption-text-author" ref={captionAuthorRef} />
          </div>
          <div className="caption-mask caption-line-meta" aria-hidden="true">
            <span className="caption-text caption-text-meta" ref={captionMetaRef} />
          </div>
        </div>

        <button
          type="button"
          className="nav-arrow-btn"
          aria-label="Next book"
          onClick={() => engineRef.current?.step(1)}
          onPointerEnter={onBtnEnter}
          onPointerLeave={onBtnLeave}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            aria-hidden="true"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>

      {/* Footer */}
      <footer className="archive-footer">
        <span>© THE LITERARY ARCHIVE</span>
        <span>20 BOOKS / A COLLECTION OF IDEAS</span>
      </footer>

      {/* Fixed SVG Paper Grain Texture (above shelf & captions, below detail sheet) */}
      <svg className="paper-grain" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
        <filter id="archive-parchment-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix
            type="matrix"
            values="0.34 0 0 0 0.24  0 0.31 0 0 0.19  0 0 0.25 0 0.13  0 0 0 0.42 0"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#archive-parchment-grain)" />
      </svg>

      {/* Book Detail Sheet (role="dialog" aria-modal="true") */}
      <div
        ref={sheetRef}
        className="detail-sheet"
        role="dialog"
        aria-modal="true"
        aria-hidden={detailOpen ? 'false' : 'true'}
        aria-label={`${detailBook.title} by ${detailBook.author}`}
        data-open="false"
      >
        <svg className="detail-sheet-grain" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
          <filter id="sheet-paper-grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="3"
              stitchTiles="stitch"
            />
            <feColorMatrix
              type="matrix"
              values="0.32 0 0 0 0.22  0 0.29 0 0 0.18  0 0 0.24 0 0.12  0 0 0 0.36 0"
            />
          </filter>
          <rect width="100%" height="100%" filter="url(#sheet-paper-grain)" />
        </svg>

        <div className="detail-header">
          <button
            ref={closeBtnRef}
            type="button"
            className="detail-close-btn"
            aria-label="Close detail sheet and return to shelf"
            onClick={handleCloseDetail}
          >
            CLOSE / RETURN TO SHELF
          </button>

          <div className="brand-logo" aria-hidden="true">
            <span className="brand-logo-top">THE</span>
            <span className="brand-logo-main">LITERARY ARCHIVE</span>
          </div>

          <span className="detail-header-right">NO. {detailBook.indexLabel} / 20</span>
        </div>

        <div className="detail-body">
          <div className="detail-info-col">
            <span className="reveal-mask">
              <span className="reveal-inner detail-author">{detailBook.author}</span>
            </span>

            <span className="reveal-mask">
              <h1 className="reveal-inner detail-title">{detailBook.title}</h1>
            </span>

            <span className="reveal-mask">
              <span className="reveal-inner detail-meta">
                {detailBook.year} / {detailBook.genre}
              </span>
            </span>

            {!showStudyNotes ? (
              <>
                <span className="reveal-mask">
                  <p className="reveal-inner detail-synopsis">{detailBook.synopsis}</p>
                </span>

                <span className="reveal-mask">
                  <span className="reveal-inner">
                    <span className="detail-section-label" style={{ display: 'block' }}>
                      Literary Themes
                    </span>
                    <span className="detail-themes-text" style={{ display: 'block' }}>
                      {detailBook.themes.join(' · ')}
                    </span>
                  </span>
                </span>

                <span className="reveal-mask">
                  <span className="reveal-inner">
                    <span className="detail-section-label" style={{ display: 'block' }}>
                      Author Biography
                    </span>
                    <p className="detail-bio">{detailBook.authorBio}</p>
                  </span>
                </span>
              </>
            ) : (
              <>
                <p className="detail-epigraph">“{detailBook.epigraphConcept}”</p>
                <p className="detail-study-note">{detailBook.studyNote}</p>
                <dl className="detail-facts">
                  <div>
                    <dt className="detail-fact-label">Setting</dt>
                    <dd className="detail-fact-value" style={{ margin: 0 }}>
                      {detailBook.setting}
                    </dd>
                  </div>
                  <div>
                    <dt className="detail-fact-label">Original Language</dt>
                    <dd className="detail-fact-value" style={{ margin: 0 }}>
                      {detailBook.originalLanguage}
                    </dd>
                  </div>
                  <div>
                    <dt className="detail-fact-label">Movement</dt>
                    <dd className="detail-fact-value" style={{ margin: 0 }}>
                      {detailBook.literaryMovement}
                    </dd>
                  </div>
                  <div>
                    <dt className="detail-fact-label">Archive Edition</dt>
                    <dd className="detail-fact-value" style={{ margin: 0 }}>
                      Volume {detailBook.roman} · {detailBook.year}
                    </dd>
                  </div>
                </dl>
              </>
            )}

            <span className="reveal-mask">
              <div className="reveal-inner detail-actions">
                <button
                  type="button"
                  className="detail-explore-btn"
                  onClick={() => setShowStudyNotes((prev) => !prev)}
                >
                  {showStudyNotes ? 'BACK TO OVERVIEW' : 'EXPLORE THE BOOK'}
                </button>
              </div>
            </span>
          </div>

          <div className="detail-cover-col">
            <div className="detail-cover-frame">
              <DetailCoverSvg
                book={detailBook}
                assetsReady={assetsReady}
                onCircleRef={handleInkCircleRef}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Custom Desktop Cursor (58x58px) */}
      <div className="custom-cursor" ref={cursorRef} data-state="default" aria-hidden="true">
        <span className="cursor-ring" />
        <span className="cursor-dot" />
        <span className="cursor-label" ref={cursorLabelRef}>
          OPEN
        </span>
      </div>
    </div>
  );
}
