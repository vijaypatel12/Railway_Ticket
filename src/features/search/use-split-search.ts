"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { ApiError, searchOnce, subscribeToStream } from "@/lib/api/client";
import type {
  DirectCheckPayload,
  DonePayload,
  ErrorPayload,
  PairMatchPayload,
  ProbeResultPayload,
  ProbeStartedPayload,
  QuotaFilterPayload,
  RouteGraphPayload,
  SearchApiError,
  SearchParams,
  SearchResult,
  StreamEvent,
  StreamEventName,
} from "@/lib/types";

export type SearchPhase = "idle" | "streaming" | "done" | "error";
export type Transport = "sse" | "snapshot";

interface State {
  phase: SearchPhase;
  params: SearchParams | null;
  events: StreamEvent[];
  result: SearchResult | null;
  error: SearchApiError | null;
  transport: Transport | null;
  naiveCalls: number;
  liveCalls: number;
  startedAt: number | null;
}

type Action =
  | { type: "START"; params: SearchParams; at: number }
  | { type: "EVENT"; event: StreamEvent }
  | { type: "DONE"; result: SearchResult; transport: Transport }
  | { type: "ERROR"; error: SearchApiError }
  | { type: "RESET" };

const INITIAL: State = {
  phase: "idle",
  params: null,
  events: [],
  result: null,
  error: null,
  transport: null,
  naiveCalls: 0,
  liveCalls: 0,
  startedAt: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "START":
      return { ...INITIAL, phase: "streaming", params: action.params, startedAt: action.at };
    case "EVENT": {
      const ev = action.event;
      let { naiveCalls, liveCalls } = state;
      if (ev.type === "route_graph_loaded") naiveCalls = ev.payload.stops;
      if (ev.type === "direct_check" && !ev.payload.replay) liveCalls = Math.max(liveCalls, 1);
      if (ev.type === "probe_result" && !ev.payload.replay) liveCalls += 1;
      return { ...state, events: [...state.events, ev], naiveCalls, liveCalls };
    }
    case "DONE":
      return {
        ...state,
        phase: "done",
        result: action.result,
        transport: action.transport,
        naiveCalls: action.result.stats.naiveCalls,
        liveCalls: action.result.stats.liveCalls,
      };
    case "ERROR":
      return { ...state, phase: "error", error: action.error };
    case "RESET":
      return INITIAL;
    default:
      return state;
  }
}

function toEvent(name: StreamEventName, data: unknown, at: number): StreamEvent {
  switch (name) {
    case "direct_check":
      return { type: name, at, payload: data as DirectCheckPayload };
    case "route_graph_loaded":
      return { type: name, at, payload: data as RouteGraphPayload };
    case "quota_filter":
      return { type: name, at, payload: data as QuotaFilterPayload };
    case "probe_started":
      return { type: name, at, payload: data as ProbeStartedPayload };
    case "probe_result":
      return { type: name, at, payload: data as ProbeResultPayload };
    case "pair_match":
      return { type: name, at, payload: data as PairMatchPayload };
    case "done":
      return { type: name, at, payload: data as DonePayload };
    case "error":
      return { type: name, at, payload: data as ErrorPayload };
  }
}

export function useSplitSearch() {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const terminalRef = useRef(false);
  const hadEventRef = useRef(false);

  const snapshotMutation = useMutation({
    mutationFn: searchOnce,
  });

  const cleanup = useCallback(() => {
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const run = useCallback(
    (params: SearchParams) => {
      cleanup();
      terminalRef.current = false;
      hadEventRef.current = false;
      dispatch({ type: "START", params, at: Date.now() });

      unsubscribeRef.current = subscribeToStream(params, {
        onEvent: (name, data) => {
          hadEventRef.current = true;
          if (name === "done") {
            terminalRef.current = true;
            dispatch({ type: "EVENT", event: toEvent(name, data, Date.now()) });
            const result = (data as DonePayload).result;
            dispatch({ type: "DONE", result, transport: "sse" });
            cleanup();
          } else if (name === "error") {
            terminalRef.current = true;
            const err = data as ErrorPayload;
            dispatch({ type: "EVENT", event: toEvent(name, data, Date.now()) });
            dispatch({ type: "ERROR", error: { code: err.code, message: err.message, retryAfterMs: err.retryAfterMs } });
            cleanup();
          } else {
            dispatch({ type: "EVENT", event: toEvent(name, data, Date.now()) });
          }
        },
        onTransportError: () => {
          if (terminalRef.current) return;
          cleanup();
          if (!hadEventRef.current) {
            // Streaming unavailable — fall back to the snapshot POST endpoint.
            snapshotMutation.mutate(params, {
              onSuccess: (result) => dispatch({ type: "DONE", result, transport: "snapshot" }),
              onError: (err) => {
                const e = err instanceof ApiError ? err : null;
                dispatch({
                  type: "ERROR",
                  error: { code: e?.code ?? "NETWORK", message: e?.message ?? "Could not reach the search API." },
                });
              },
            });
          } else {
            dispatch({
              type: "ERROR",
              error: {
                code: "CONNECTION_LOST",
                message: "The live agent stream dropped mid-search. Nothing was booked — try again.",
              },
            });
          }
        },
      });
    },
    [cleanup, snapshotMutation]
  );

  const reset = useCallback(() => {
    cleanup();
    terminalRef.current = false;
    hadEventRef.current = false;
    dispatch({ type: "RESET" });
  }, [cleanup]);

  const retry = useCallback(() => {
    if (state.params) run(state.params);
  }, [run, state.params]);

  return {
    phase: state.phase,
    params: state.params,
    events: state.events,
    result: state.result,
    error: state.error,
    transport: state.transport,
    naiveCalls: state.naiveCalls,
    liveCalls: state.liveCalls,
    startedAt: state.startedAt,
    snapshotPending: snapshotMutation.isPending,
    run,
    reset,
    retry,
  };
}

export type SplitSearch = ReturnType<typeof useSplitSearch>;
