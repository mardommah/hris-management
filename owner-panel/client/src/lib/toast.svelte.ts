export const toasts = $state<{ id: number; message: string; error: boolean }[]>([]);
let next = 0;

export function toast(message: string, error = false) {
  const id = next++;
  toasts.push({ id, message, error });
  setTimeout(() => {
    const i = toasts.findIndex((t) => t.id === id);
    if (i >= 0) toasts.splice(i, 1);
  }, error ? 6000 : 3500);
}
