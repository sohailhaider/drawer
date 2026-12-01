"use client";

import { memo } from "react";
import {
  ROLES,
  formatMs,
  formatPct,
  formatRate,
  type Overrides,
  type SimNode,
  type SimResult,
} from "@/lib/simulate";
import { Icon } from "./Icon";

interface Props {
  result: SimResult | null;
  rps: number;
  onRps: (rps: number) => void;
  onOverride: (id: string, patch: Overrides) => void;
  onToggleDown: (id: string) => void;
  onSelect: (ids: string[]) => void;
  onReset: () => void;
  onClose: () => void;
}

function tone(n: SimNode): string {
  if (n.down) return "down";
  if (n.load <= 0) return "idle";
  if (n.utilisation >= 1) return "over";
  if (n.utilisation >= 0.75) return "hot";
  if (n.utilisation >= 0.5) return "warn";
  return "ok";
}

export const SimPanel = memo(function SimPanel(p: Props) {
  const r = p.result;
  const nodes = r ? [...r.nodes].sort((a, b) => b.utilisation - a.utilisation) : [];

  return (
    <aside className="card sim-panel" aria-label="Simulation">
      <header className="sim-head">
        <div>
          <h2>Run some traffic</h2>
          <p>A rough queueing model of what is drawn — not a load test.</p>
        </div>
        <button type="button" className="btn" onClick={p.onClose} aria-label="Close">
          <Icon name="close" />
        </button>
      </header>

      <div className="sim-traffic">
        <label htmlFor="sim-rps">Requests a second</label>
        <div className="sim-traffic-row">
          <input
            id="sim-rps"
            type="number"
            min={1}
            step={10}
            value={Math.round(p.rps)}
            onChange={(e) => p.onRps(Math.max(1, Number(e.target.value) || 1))}
          />
          {[2, 10, 100].map((x) => (
            <button
              key={x}
              type="button"
              className="sim-chip"
              onClick={() => p.onRps(Math.round(p.rps * x))}
              title={`${x}× the traffic`}
            >
              ×{x}
            </button>
          ))}
          <button type="button" className="sim-chip" onClick={p.onReset} title="Back to the defaults">
            reset
          </button>
        </div>
      </div>

      {r && r.empty ? (
        <p className="sim-empty">
          Nothing to run yet. Draw some boxes and join them with arrows — the arrows
          are what the traffic follows.
        </p>
      ) : r ? (
        <>
          <div className="sim-stats">
            <div>
              <strong>{formatRate(r.rps)}/s</strong>
              <span>in</span>
            </div>
            <div>
              <strong>{formatMs(r.p50)}</strong>
              <span>p99 {formatMs(r.p99)}</span>
            </div>
            <div>
              <strong>
                {r.headroom >= 100
                  ? "100×+"
                  : r.headroom >= 1
                    ? `${r.headroom.toFixed(1)}×`
                    : `${(1 / Math.max(r.headroom, 0.001)).toFixed(1)}×`}
              </strong>
              <span>{r.headroom >= 1 ? "headroom" : "beyond capacity"}</span>
            </div>
          </div>

          {r.findings.length > 0 && (
            <section className="sim-findings">
              {r.findings.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`sim-finding ${f.severity}`}
                  onClick={() => p.onSelect(f.nodeIds)}
                  title="Select this on the board"
                >
                  <span className="sim-dot" />
                  <span>
                    <strong>{f.title}</strong>
                    <span>{f.detail}</span>
                  </span>
                </button>
              ))}
            </section>
          )}

          <section className="sim-nodes">
            <h3>Boxes</h3>
            {nodes.map((n) => (
              <div key={n.id} className={`sim-node ${tone(n)}`}>
                <div className="sim-node-top">
                  <button
                    type="button"
                    className="sim-node-name"
                    onClick={() => p.onSelect([n.id])}
                    title="Select on the board"
                  >
                    {n.label}
                  </button>
                  <span className="sim-util">
                    {n.down
                      ? "down"
                      : n.role === "client"
                        ? "source"
                        : n.load > 0
                          ? formatPct(n.utilisation)
                          : "—"}
                  </span>
                </div>
                <div className="sim-bar">
                  <i
                    style={{
                      width:
                        n.role === "client"
                          ? "0%"
                          : `${Math.min(n.utilisation, 1.4) * 71}%`,
                    }}
                  />
                </div>
                <div className="sim-node-foot">
                  <span>
                    {n.role === "client"
                      ? `Client · sends ${formatRate(n.load)}/s`
                      : `${ROLES[n.role].label} · ${formatRate(n.load)} of ${formatRate(
                          n.capacity * n.instances,
                        )}/s`}
                  </span>
                  <span className="sim-steppers">
                    <button
                      type="button"
                      onClick={() =>
                        p.onOverride(n.id, { instances: Math.max(1, n.instances - 1) })
                      }
                      aria-label={`One fewer ${n.label}`}
                    >
                      <Icon name="minus" size={13} />
                    </button>
                    <b>×{n.instances}</b>
                    <button
                      type="button"
                      onClick={() =>
                        p.onOverride(n.id, { instances: Math.min(64, n.instances + 1) })
                      }
                      aria-label={`One more ${n.label}`}
                    >
                      <Icon name="plus" size={13} />
                    </button>
                    <button
                      type="button"
                      className={`sim-kill${n.down ? " on" : ""}`}
                      onClick={() => p.onToggleDown(n.id)}
                      title={n.down ? "Bring it back" : "Take it down and see what follows"}
                    >
                      {n.down ? "revive" : "fail"}
                    </button>
                  </span>
                </div>
              </div>
            ))}
          </section>
        </>
      ) : null}
    </aside>
  );
});
