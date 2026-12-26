import { useEffect, useRef, useState, type RefObject } from "react";
import type { BackroomsEngine } from "@/lib/game/engine";
import { phoneColor } from "@/lib/game/phone";
import { openPhoneRoom, type PhoneStatus } from "@/lib/game/phone-room";

export function PhoneControls({ engine, relay }: {
  engine: RefObject<BackroomsEngine | null>;
  relay: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const session = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<PhoneStatus>("idle");

  useEffect(() => {
    function stop() {
      session.current?.abort();
      setStatus("idle");
    }
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      session.current?.abort();
    };
  }, []);

  function disconnect() {
    session.current?.abort();
    setStatus("idle");
    dialog.current?.close();
  }

  function connect() {
    session.current?.abort();
    session.current = new AbortController();
    const { signal } = session.current;
    setStatus("opening");
    void openPhoneRoom(relay, signal, (input) => engine.current?.setPhone(input), (value) => {
      if (signal.aborted) return;
      setStatus(value);
      if (value === "paired") dialog.current?.close();
    }).catch(() => {
      if (!signal.aborted) setStatus("error");
    });
  }

  const paired = status === "paired" || status === "lost";
  return (
    <>
      <button className="phone-button" onClick={() => dialog.current?.showModal()} aria-live="polite">
        {paired ? <><span style={{ color: phoneColor }}>P1 PHONE</span> · {status === "lost" ? "RECONNECTING" : "CONNECTED"}</>
          : status === "error" ? "PHONE OFFLINE · RETRY" : "PHONE CONTROLS"}
      </button>
      <dialog ref={dialog} className="settings-dialog phone-dialog" aria-labelledby="phone-title"
        onCancel={() => { if (!paired) disconnect(); }}>
        <div className="settings-heading">
          <h2 id="phone-title">PHONE CONTROLS · P1</h2>
          <button aria-label="Close phone controls" onClick={() => paired ? dialog.current?.close() : disconnect()}>×</button>
        </div>
        <div aria-live="polite">
          {status === "opening" && <p>Connecting to Controller+…</p>}
          {typeof status === "object" && (
            <>
              {/* Decode as an image. Never put relay markup into the document. */}
              {status.qr && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={status.qr} alt="Scan to join as P1" onError={() => {
                  if (status.code) setStatus({ ...status, qr: "" });
                  else {
                    session.current?.abort();
                    setStatus("error");
                  }
                }} />
              )}
              {status.code && <strong>ENTER CODE · {status.code}</strong>}
              <p>{status.qr && "Scan with your phone camera and choose “Join in your browser”. "}{status.code && "For manual entry, use Enter Code on controller.plus."} Choose Play or Skip, then tap Record or Resume.</p>
            </>
          )}
          {paired && <p>{status === "lost" ? "Connection lost. Return in the same phone tab to reconnect." :
            "P1 phone connected. Hold Run to sprint. Tap Jump again in the air. Hold E at an unstable wall."}</p>}
          {(status === "idle" || status === "error") && (
            <>
              {status === "error" && <p>Phone unavailable. Check your connection or play locally.</p>}
              <p>Connect one phone through the Controller+ relay at {relay}. It carries controls and pairing details. The phone site may count usage.</p>
              <p>No account or app needed. Only share the code with your player. In-game computers stay local.</p>
              <button className="settings-done" onClick={connect}>{status === "error" ? "RETRY" : "CONNECT PHONE"}</button>
            </>
          )}
        </div>
        <button className="settings-done" onClick={disconnect}>{paired ? "DISCONNECT" : "CANCEL"}</button>
      </dialog>
    </>
  );
}
