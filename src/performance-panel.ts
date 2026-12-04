type RenderMetrics = { calls: number; triangles: number };

const SAMPLE_MS = 500;
const integer = new Intl.NumberFormat('es-ES');
const rate = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });

export function mountPerformancePanel(panel: HTMLElement) {
  const fps = panel.querySelector<HTMLElement>('#performance-fps')!;
  const calls = panel.querySelector<HTMLElement>('#performance-calls')!;
  const triangles = panel.querySelector<HTMLElement>('#performance-triangles')!;
  let started: number | undefined;
  let frames = 0;

  function resetSample() {
    if (started === undefined) return;
    started = undefined;
    frames = 0;
    fps.textContent = calls.textContent = triangles.textContent = '—';
  }

  function updateCounts(metrics: RenderMetrics) {
    calls.textContent = integer.format(metrics.calls);
    triangles.textContent = integer.format(metrics.triangles);
  }

  return {
    toggle() {
      panel.hidden = !panel.hidden;
      if (panel.hidden) resetSample();
    },
    resetSample,
    recordFrame(now: number, metrics: RenderMetrics) {
      if (panel.hidden) return;
      if (started === undefined) {
        started = now;
        updateCounts(metrics);
        return;
      }
      frames++;
      const elapsed = now - started;
      if (elapsed < SAMPLE_MS) return;
      fps.textContent = rate.format(frames * 1000 / elapsed);
      updateCounts(metrics);
      started = now;
      frames = 0;
    },
  };
}
