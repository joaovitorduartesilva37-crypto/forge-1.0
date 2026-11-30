/**
 * Limpa espaços extras preservando maiúsculas e acentos digitados pelo usuário
 * para exibição fiel na interface.
 */
export function cleanExerciseName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Normaliza o nome de um exercício para comparação e deduplicação:
 * trim, colapso de espaços internos, minúsculas e remoção de acentos.
 */
export function normalizeExerciseName(raw: string): string {
  return cleanExerciseName(raw)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}
