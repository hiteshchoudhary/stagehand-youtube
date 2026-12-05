import { useEffect, useMemo, useRef, useState } from "react";

type Status = "idle" | "queued" | "starting" | "working" | "needs_human" | "done" | "failed" | "stopped";

type Agent = {
  id: string;
  company: string;
  url: string;
  status: Status;
  logs: { t: number; m: string }[];
  sessionId?: string;
  liveViewUrl?: string;
  replayUrl?: string;
  usedSavedLogin?: boolean;
  humanHint?: string;
  invoice?: { number: string; period: string; issueDate: string; amount: number; status: string };
  file?: string;
  error?: string;
  startedAt?: number;
  finishedAt?: number;
};

type RunState = {
  mode: "live" | "demo";
  period: string;
  running: boolean;
  startedAt?: number;
  finishedAt?: number;
  missingConfig: string[];
  savedLogins?: number;
  agents: Agent[];
};

const STATUS_LABEL: Record<Status, string> = {
  idle: "Ready",
  queued: "Queued",
  starting: "Starting",
  working: "Working",
  needs_human: "Needs you",
  done: "Done",
  failed: "Failed",
  stopped: "Stopped",
};

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

function useRunState() {
  const [state, setState] = useState<RunState | null>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    // The server pings every 5s. If the stream goes quiet (server restart, proxy hiccup),
    // tear it down and open a fresh one so the screen never freezes on old data.
    let es: EventSource | undefined;
    let lastSeen = Date.now();
    const connect = () => {
      es?.close();
      lastSeen = Date.now();
      es = new EventSource("/api/events");
      es.onopen = () => setConnected(true);
      es.onerror = () => setConnected(false);
      es.onmessage = (e) => {
        lastSeen = Date.now();
        setConnected(true);
        setState(JSON.parse(e.data));
      };
      es.addEventListener("ping", () => (lastSeen = Date.now()));
    };
    connect();
    const watchdog = setInterval(() => {
      if (Date.now() - lastSeen > 12_000) {
        setConnected(false);
        connect();
      }
    }, 3000);
    return () => {
      clearInterval(watchdog);
      es?.close();
    };
  }, []);
  return { state, connected };
}

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

const host = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return "URL not set";
  }
};

async function post(path: string): Promise<string | undefined> {
  const res = await fetch(path, { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? res.statusText);
  return body.message;
}

export function App() {
  const { state, connected } = useRunState();
  const [focusId, setFocusId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const now = useNow(!!state?.running);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const agents = state?.agents ?? [];
  const focused = agents.find((a) => a.id === focusId) ?? null;
  const done = agents.filter((a) => a.status === "done");
  const total = done.reduce((s, a) => s + (a.invoice?.amount ?? 0), 0);
  const unpaid = done.filter((a) => a.invoice && !/^paid$/i.test(a.invoice.status)).length;
  const elapsed = state?.startedAt ? (state.finishedAt ?? now) - state.startedAt : 0;
  const hasRun = !!state?.startedAt;

  const feed = useMemo(
    () =>
      agents
        .flatMap((a) => a.logs.map((l) => ({ ...l, company: a.company, id: a.id })))
        .sort((x, y) => y.t - x.t),
    [agents],
  );

  const act = (path: string) => () => {
    setError(null);
    setBusy(path);
    post(path)
      .then((message) => message && setToast({ text: message, key: Date.now() }))
      .catch((e) => setError(e.message))
      .finally(() => setBusy(null));
  };
  const saved = state?.savedLogins ?? 0;

  if (!state) {
    return <div className="boot">{connected ? "Loading…" : "Connecting to the local agent server on :8787…"}</div>;
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <Mark />
          <div>
            <h1>Invoice Run</h1>
            <p>
              {agents.length} client portals · {state.period}
            </p>
          </div>
        </div>

        <div className="topbar-meta">
          {!connected && <span className="mode mode-offline">Reconnecting…</span>}
          <span className={`mode mode-${state.mode}`}>{state.mode === "live" ? "Browserbase" : "Demo data"}</span>
          <span className="timer" aria-label="Elapsed time">
            {clock(elapsed)}
          </span>
        </div>

        <div className="topbar-actions">
          <button
            className="btn ghost"
            onClick={act("/api/reset-logins")}
            disabled={state.running || saved === 0 || busy === "/api/reset-logins"}
            title="Next run starts with fresh browser contexts"
          >
            {busy === "/api/reset-logins"
              ? "Forgetting…"
              : state.running
                ? "Forget saved logins"
                : saved === 0
                ? "No saved logins"
                : `Forget ${saved} saved login${saved === 1 ? "" : "s"}`}
          </button>
          {state.running ? (
            <button className="btn danger" onClick={act("/api/stop")}>
              <StopIcon /> Stop all
            </button>
          ) : (
            <button className="btn primary" onClick={act("/api/run")} disabled={state.missingConfig.length > 0}>
              <PlayIcon /> Collect invoices
            </button>
          )}
        </div>
      </header>

      {(state.missingConfig.length > 0 || error) && (
        <div className="notice" role="alert">
          {error ? <strong>{error}.</strong> : null}{" "}
          {state.missingConfig.length > 0 && (
            <>
              Add to <code>.env</code> and restart the server: {state.missingConfig.map((k) => <code key={k}>{k}</code>)}
            </>
          )}
        </div>
      )}

      <main className="layout">
        <section className="grid" aria-label="Agents">
          {agents.map((a, i) => (
            <AgentTile key={a.id} agent={a} index={i + 1} mode={state.mode} onOpen={() => setFocusId(a.id)} />
          ))}
          <div className="summary">
            <div className="summary-head">This run</div>
            <div className="summary-big">
              <span className="num">{done.length}</span>
              <span className="of">/ {agents.length}</span>
            </div>
            <div className="summary-label">invoices collected</div>
            <dl className="summary-stats">
              <div>
                <dt>Total billed</dt>
                <dd className="num">{inr(total)}</dd>
              </div>
              <div>
                <dt>Not yet paid</dt>
                <dd className="num">{unpaid}</dd>
              </div>
              <div>
                <dt>Saved logins used</dt>
                <dd className="num">{agents.filter((a) => a.usedSavedLogin).length}</dd>
              </div>
            </dl>
          </div>
        </section>

        <aside className="side">
          <section className="panel feed">
            <h2>
              Activity
              <button
                className="clear-btn"
                onClick={act("/api/clear")}
                disabled={state.running || !hasRun}
                title={state.running ? "Stop the run first" : "Clear activity, tiles and results from the screen (PDFs on disk stay)"}
              >
                Clear
              </button>
            </h2>
            {feed.length === 0 ? (
              <p className="empty">Every step each agent takes shows up here.</p>
            ) : (
              <ol>
                {feed.map((l, i) => (
                  <li key={`${l.id}-${l.t}-${i}`}>
                    <time>{clock(l.t - (state.startedAt ?? l.t))}</time>
                    <span className={`tag tag-${l.id}`}>{l.company}</span>
                    <span className="msg">{l.m}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="panel files">
            <h2>
              Collected invoices <span className="folder">invoices/{state.period.toLowerCase().replace(/\s+/g, "-")}/</span>
            </h2>
            {done.length === 0 ? (
              <p className="empty">{hasRun ? "Waiting for the first download…" : "PDFs land here and in the folder on disk."}</p>
            ) : (
              <table>
                <tbody>
                  {done.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <div className="co">{a.company}</div>
                        <div className="inv">{a.invoice?.number}</div>
                      </td>
                      <td className="num right">{a.invoice ? inr(a.invoice.amount) : "—"}</td>
                      <td>
                        <Badge status={a.invoice?.status ?? ""} />
                      </td>
                      <td className="right">
                        {a.file && (
                          <a className="pdf" href={`/${a.file}`} target="_blank" rel="noreferrer">
                            PDF
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </aside>
      </main>

      {toast && (
        <div className="toast" role="status" key={toast.key}>
          <CheckIcon /> {toast.text}
        </div>
      )}

      {focused && <FocusView agent={focused} startedAt={state.startedAt} onClose={() => setFocusId(null)} />}
    </div>
  );
}

// Live View renders the real 1280×800 page; scale it down to fit the tile.
function useFitScale() {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => el.style.setProperty("--s", String(entry.contentRect.width / 1280)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return ref;
}

function AgentTile({ agent, index, mode, onOpen }: { agent: Agent; index: number; mode: RunState["mode"]; onOpen: () => void }) {
  const last = agent.logs[agent.logs.length - 1]?.m;
  const screenRef = useFitScale();
  return (
    <article className={`tile s-${agent.status}`}>
      <header className="tile-head">
        <span className="idx">{String(index).padStart(2, "0")}</span>
        <div className="tile-title">
          <h3>{agent.company}</h3>
          <span className="host">{host(agent.url)}</span>
        </div>
        <span className={`pill p-${agent.status}`}>
          {(agent.status === "working" || agent.status === "starting") && <span className="pulse" />}
          {STATUS_LABEL[agent.status]}
        </span>
      </header>

      <button className="screen" ref={screenRef} onClick={onOpen} aria-label={`Open ${agent.company} live view`}>
        {agent.liveViewUrl && agent.status !== "done" && agent.status !== "failed" && agent.status !== "stopped" ? (
          <iframe src={`${agent.liveViewUrl}&navbar=false`} title={`${agent.company} live view`} tabIndex={-1} />
        ) : (
          <Placeholder agent={agent} mode={mode} />
        )}
        {agent.status === "needs_human" && (
          <div className="human">
            <strong>Your turn</strong>
            <span>{agent.humanHint ?? "This portal needs a person."}</span>
            <span className="human-cta">Click to take over</span>
          </div>
        )}
      </button>

      <footer className="tile-foot">
        {agent.status === "done" && agent.invoice ? (
          <span className="result">
            <span className="inv">{agent.invoice.number}</span>
            <span className="num">{inr(agent.invoice.amount)}</span>
          </span>
        ) : agent.status === "failed" ? (
          <span className="err" title={agent.error}>
            {agent.error}
          </span>
        ) : (
          <span className="step">{last ?? "Waiting to start"}</span>
        )}
        {agent.usedSavedLogin && <span className="saved">Saved login</span>}
      </footer>
    </article>
  );
}

function Placeholder({ agent, mode }: { agent: Agent; mode: RunState["mode"] }) {
  if (agent.status === "done") {
    return (
      <div className="ph ph-done">
        <CheckIcon />
        <span>Invoice saved</span>
      </div>
    );
  }
  if (agent.status === "failed") return <div className="ph ph-fail">Run failed. Open for details.</div>;
  if (agent.status === "stopped") return <div className="ph">Stopped</div>;
  if (agent.status === "idle") return <div className="ph">{host(agent.url)}</div>;
  if (agent.status === "queued") return <div className="ph">Waiting for a free browser</div>;
  // Starting, or demo mode where there's no real browser to show.
  return (
    <div className="ph ph-run">
      <div className="ph-bar">
        <i />
        <i />
        <i />
        <span>{host(agent.url)}</span>
      </div>
      <div className="ph-step">{agent.logs[agent.logs.length - 1]?.m ?? "Starting browser…"}</div>
      {mode === "demo" && <div className="ph-note">Demo mode: no live browser</div>}
    </div>
  );
}

function FocusView({ agent, startedAt, onClose }: { agent: Agent; startedAt?: number; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const interactive = !!agent.liveViewUrl && !["done", "failed", "stopped"].includes(agent.status);

  return (
    <div className="focus" role="dialog" aria-modal="true" aria-label={`${agent.company} details`} onClick={onClose}>
      <div className="focus-card" onClick={(e) => e.stopPropagation()}>
        <header className="focus-head">
          <div>
            <h2>{agent.company}</h2>
            <span className="host">{agent.url || "URL not set"}</span>
          </div>
          <span className={`pill p-${agent.status}`}>{STATUS_LABEL[agent.status]}</span>
          <button className="btn ghost" onClick={onClose} aria-label="Close">
            Close <kbd>Esc</kbd>
          </button>
        </header>

        <div className="focus-body">
          <div className={`focus-screen ${agent.status === "needs_human" ? "is-human" : ""}`}>
            {interactive ? (
              <iframe src={`${agent.liveViewUrl}&navbar=false`} title={`${agent.company} live view (interactive)`} allow="clipboard-read; clipboard-write" />
            ) : (
              <Placeholder agent={agent} mode="live" />
            )}
            {agent.status === "needs_human" && (
              <div className="focus-human">
                <strong>You're in control.</strong> {agent.humanHint} Type it into the page; the agent continues on its own.
              </div>
            )}
          </div>

          <div className="focus-side">
            {agent.invoice && (
              <dl className="facts">
                <div>
                  <dt>Invoice</dt>
                  <dd>{agent.invoice.number}</dd>
                </div>
                <div>
                  <dt>Period</dt>
                  <dd>{agent.invoice.period}</dd>
                </div>
                <div>
                  <dt>Amount</dt>
                  <dd className="num">{inr(agent.invoice.amount)}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>
                    <Badge status={agent.invoice.status} />
                  </dd>
                </div>
              </dl>
            )}
            <h3>Steps</h3>
            <ol className="steps">
              {agent.logs.map((l, i) => (
                <li key={i}>
                  <time>{clock(l.t - (startedAt ?? l.t))}</time>
                  <span>{l.m}</span>
                </li>
              ))}
              {agent.logs.length === 0 && <li className="empty">No steps yet.</li>}
            </ol>
            <div className="links">
              {agent.file && (
                <a className="btn" href={`/${agent.file}`} target="_blank" rel="noreferrer">
                  Open PDF
                </a>
              )}
              {agent.replayUrl && (
                <a className="btn ghost" href={agent.replayUrl} target="_blank" rel="noreferrer">
                  Session replay ↗
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Badge({ status }: { status: string }) {
  const kind = /^paid$/i.test(status) ? "paid" : /unpaid|overdue/i.test(status) ? "unpaid" : "pending";
  const label = status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
  return <span className={`badge b-${kind}`}>{label}</span>;
}

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="7" fill="currentColor" />
      <path d="M10 10h12M10 15h12M10 20h7" stroke="var(--paper)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="22" cy="21" r="3" fill="var(--signal)" />
    </svg>
  );
}

const PlayIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <path d="M4.5 3.2v9.6L12.5 8z" fill="currentColor" />
  </svg>
);
const StopIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <rect x="4" y="4" width="8" height="8" rx="1.5" fill="currentColor" />
  </svg>
);
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
    <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
