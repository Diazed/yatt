import { ref, watch } from 'vue';
import * as E from 'fp-ts/Either';
import { fetchGitLabImage, type TodoDto } from '../../api';
import { isGitLabTodo } from '../../board/composables/externalTodoHelpers';

const isSameOriginAsGitLab = (src: string, gitlabUrl: string | null): boolean => {
  if (!gitlabUrl) return false;
  try {
    return new URL(src).origin === new URL(gitlabUrl).origin;
  } catch {
    return false;
  }
};

const isGitLabImageSource = (todo: TodoDto, src: string): boolean => {
  if (!isGitLabTodo(todo)) return false;
  if (src.startsWith('/')) return true;
  return isSameOriginAsGitLab(src, todo.gitlab_url);
};

export function useGitLabImages(getTodo: () => TodoDto | null) {
  const imageCache = ref<Record<string, string>>({});
  const inFlight = new Set<string>();
  const failedUrls = new Set<string>();

  watch(
    () => getTodo()?.id ?? null,
    () => {
      imageCache.value = {};
      inFlight.clear();
      failedUrls.clear();
    }
  );

  const loadGitLabImage = async (todoId: string, src: string) => {
    inFlight.add(src);
    try {
      const res = await fetchGitLabImage(todoId, src)();
      if (getTodo()?.id !== todoId) return;
      if (E.isRight(res)) {
        imageCache.value = { ...imageCache.value, [src]: res.right };
      } else {
        failedUrls.add(src);
      }
    } finally {
      inFlight.delete(src);
    }
  };

  const resolveGitLabImageUrl = (src: string): string | null => {
    const todo = getTodo();
    if (!todo || !isGitLabImageSource(todo, src)) return src;
    if (imageCache.value[src]) return imageCache.value[src];
    if (!inFlight.has(src) && !failedUrls.has(src)) {
      void loadGitLabImage(todo.id, src);
    }
    return null;
  };

  return { resolveGitLabImageUrl };
}
