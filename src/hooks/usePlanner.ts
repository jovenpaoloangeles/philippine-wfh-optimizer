import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { DEFAULT_CONFIG, decodeConfig, loadConfig, saveConfig, toPlanInput, type PlannerConfig } from '@/utils/config';
import { createPlan, suggestBreaks } from '@/utils/planner';
import type { Mark } from '@/utils/types';

const MAX_UNDO = 20;

interface State {
  config: PlannerConfig;
  /** Earlier versions of the pinned dates, newest last. */
  undo: PlannerConfig['marks'][];
  /** Viewing someone else's link: nothing is saved until the user keeps it. */
  shared: boolean;
}

const initialState = (): State => {
  const shared = decodeConfig(new URLSearchParams(window.location.search));
  return { config: shared ?? loadConfig() ?? DEFAULT_CONFIG, undo: [], shared: shared !== null };
};

/** Owns the settings and derives the plan from them, so the two can never disagree. */
export const usePlanner = (today: Date) => {
  const [{ config, undo, shared }, setState] = useState<State>(initialState);

  useEffect(() => {
    if (!shared) saveConfig(config);
  }, [config, shared]);

  // Dragging a slider stays smooth: React may skip plans that are already outdated.
  const deferred = useDeferredValue(config);
  const input = useMemo(() => toPlanInput(deferred, today), [deferred, today]);
  const plan = useMemo(() => createPlan(input), [input]);
  const suggestions = useMemo(() => suggestBreaks(input), [input]);

  const update = useCallback(
    (patch: Partial<Omit<PlannerConfig, 'marks'>>) => setState(s => ({ ...s, config: { ...s.config, ...patch } })),
    []
  );

  /** Pins dates, or removes the pin when the mark is null. */
  const mark = useCallback(
    (changes: Record<string, Mark | null>) =>
      setState(s => {
        const marks = { ...s.config.marks };
        for (const [iso, value] of Object.entries(changes)) {
          if (value) marks[iso] = value;
          else delete marks[iso];
        }
        return { ...s, config: { ...s.config, marks }, undo: [...s.undo, s.config.marks].slice(-MAX_UNDO) };
      }),
    []
  );

  const undoMark = useCallback(
    () =>
      setState(s =>
        s.undo.length === 0
          ? s
          : { ...s, config: { ...s.config, marks: s.undo[s.undo.length - 1] }, undo: s.undo.slice(0, -1) }
      ),
    []
  );

  const closeShared = useCallback((keep: boolean) => {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    setState(s => (keep ? { ...s, shared: false } : { config: loadConfig() ?? DEFAULT_CONFIG, undo: [], shared: false }));
  }, []);

  return { config, plan, suggestions, shared, canUndo: undo.length > 0, update, mark, undoMark, closeShared };
};
