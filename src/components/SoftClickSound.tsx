import { useEffect } from "react";

let sharedAudioContext: AudioContext | null = null;

function playSoftClick() {
  if (typeof window === "undefined" || !window.AudioContext) return;

  try {
    const AudioContextConstructor = window.AudioContext;
    sharedAudioContext ??= new AudioContextConstructor();
    const context = sharedAudioContext;

    if (context.state === "suspended") {
      void context.resume().catch(() => undefined);
    }

    const now = context.currentTime;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.linearRampToValueAtTime(0.022, now + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    envelope.connect(context.destination);

    // A pair of gentle sine tones gives clicks a soft, musical character.
    for (const [frequency, volume] of [
      [740, 1],
      [1110, 0.2],
    ] as const) {
      const oscillator = context.createOscillator();
      const voiceGain = context.createGain();

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, now);
      voiceGain.gain.setValueAtTime(volume, now);
      oscillator.connect(voiceGain);
      voiceGain.connect(envelope);
      oscillator.start(now);
      oscillator.stop(now + 0.09);
    }
  } catch {
    // Audio is an enhancement: unsupported or blocked audio must never affect the app.
  }
}

export function SoftClickSound() {
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const control = target.closest(
        'button, a[href], [role="button"], [role="link"], [role="tab"], input:not([type="hidden"]), textarea, select, summary, label[for], [data-click-sound]',
      );

      if (!control) return;
      if (
        control.matches(":disabled, [aria-disabled='true'], [data-no-click-sound]") ||
        control.closest("[data-no-click-sound]")
      ) {
        return;
      }

      playSoftClick();
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  return null;
}
