"use strict";

const { ipcMain } = require("electron");

function knowledgeModule() {
  return require("../../src/knowledge/index.js");
}

/**
 * Normalize a raw knowledge hit to a consistent shape.
 * @param {Record<string, unknown>} hit
 * @returns {{ id: string; text: string; score: number; [key: string]: unknown }}
 */
function normalizeHit(hit) {
  return {
    id: hit?.chunkid ?? hit?.chunk_id ?? hit?.id ?? "",
    docid: hit?.docid ?? hit?.doc_id ?? "",
    sourcetype: hit?.sourcetype ?? hit?.source_type ?? "",
    sprint: hit?.sprint ?? null,
    featurearea: hit?.featurearea ?? hit?.feature_area ?? "",
    path: hit?.path ?? "",
    section: hit?.section ?? "",
    importance: hit?.importance ?? 0,
    score: toScoreNumber(hit?.score),
    text: hit?.text ?? "",
  };
}

/**
 * Coerce an arbitrary value to a finite number score in [0, 1].
 * @param {unknown} raw
 * @returns {number}
 */
function toScoreNumber(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function registerKnowledgeHandlers() {
  ipcMain.handle("knowledge:ingest", async (_event, payload) => {
    const { ingest } = knowledgeModule();
    return await ingest({
      workspaceId: payload?.workspaceId ?? null,
      repoPath: payload?.repoPath ?? null,
      sprintHistory: payload?.sprintHistory ?? null,
    });
  });

  ipcMain.handle("knowledge:search", async (_event, query, options) => {
    const { search } = knowledgeModule();
    const raw = await search(query, {
      workspaceId: options?.workspaceId ?? undefined,
      limit: options?.limit ?? 10,
      filter: options?.filter ?? undefined,
      minScore: options?.minScore ?? undefined,
    });
    const hits = Array.isArray(raw?.hits) ? raw.hits : Array.isArray(raw) ? raw : [];
    return {
      ok: true,
      query,
      hits: hits.map(normalizeHit),
    };
  });

  ipcMain.handle("knowledge:buildPromptContext", async (_event, payload) => {
    const { buildPromptContext } = knowledgeModule();
    return await buildPromptContext({
      workspaceId: payload?.workspaceId ?? null,
      query: payload?.query ?? "",
      limit: payload?.limit ?? 5,
      minScore: payload?.minScore ?? undefined,
    });
  });
}

module.exports = { registerKnowledgeHandlers, normalizeHit, toScoreNumber };
