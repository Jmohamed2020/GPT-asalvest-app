"use client";
import { demo } from "../lib/data";
import { demoKey, pilot } from "../lib/demo";
import { blank } from "../lib/herd";
export function Banner({ member = false }: { member?: boolean }) {
  function reset(empty: boolean) {
    if (
      confirm(
        empty
          ? "Clear all sandbox records and start blank?"
          : "Replace all sandbox edits with Garissa sample data?",
      )
    ) {
      localStorage.setItem(demoKey, JSON.stringify(empty ? blank() : pilot()));
      location.reload();
    }
  }
  return (
    <div className="demo-bar no-print">
      <strong>{demo ? "Sandbox" : "ASALvest"}</strong>
      <a href={member ? "/admin" : "/member"}>
        {member ? "ASALvest Admin Portal" : "Member Read-Only View"} →
      </a>
      {demo && (
        <>
          <button onClick={() => reset(false)}>Load Dummy Data</button>
          <button onClick={() => reset(true)}>
            Clear All Data (Start Blank)
          </button>
        </>
      )}
    </div>
  );
}
