import { resolve } from 'path';
import { existsSync, readFileSync, rmSync } from 'fs';
import { defineConfig } from 'vite';
import dts from "vite-plugin-dts";
import { viteStaticCopy as copy } from 'vite-plugin-static-copy';
import react, { toSourceTarget } from './plugins/vite-plugin-react-wrapper';
import glob from './plugins/vite-plugin-glob-resolve';
import stripCssComments from './plugins/vite-plugin-strip-css-comments';

/**
 * 빌드 엔트리 = `exports` 가 가리키는 소스 모듈 전부. 배럴만 엔트리로 두면 다시 내보내기만 하는 모듈(`./base` ·
 * `./events`)을 Rollup 이 합쳐 없애 그 서브패스가 게시본에서 풀리지 않는다 — 키를 더하면 엔트리도 따라온다.
 * 게시 워크플로는 빌드 전에 대상을 `./dist/` 로 바꾼다 — 그래도 같은 엔트리가 나와야 한다(`toSourceTarget`).
 */
const exportEntries: string[] = Object.values(
  JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8')).exports as Record<string, unknown>,
)
  .flatMap(v => (typeof v === 'string' ? [v] : typeof v === 'object' && v ? Object.values(v) : []))
  .filter((v): v is string => typeof v === 'string' && v.endsWith('.js') && !v.includes('*'))
  .map(v => resolve(__dirname, toSourceTarget(v).replace(/\.js$/, '.ts')))
  .filter(existsSync); // 생성물(`./react`)은 소스가 없다

export default defineConfig({
  // 개발 서버 설정
  server: {
    open: "./tests/index.html",
    port: 5173,
  },

  // 빌드 설정
  build: {
    target: 'esnext',
    outDir: 'dist',
    emptyOutDir: true,
    copyPublicDir: false,
    minify: false,
    lib: {
      entry: [...new Set([resolve(__dirname, 'src/index.ts'), ...exportEntries])],
      formats: ['es'],
      fileName: (format: string, entry: string): string => {
        return format === 'es' ? `${entry}.js` : `${entry}.${format}.js`;
      },
    },
    rolldownOptions: {
      // 외부 종속성 라이브러리
      external: [
        /^@floating-ui.*/,
        /^lit.*/,
        /^focus-trap.*/,
        /^tabbable.*/,
      ],
      output: {
        preserveModules: true,
        preserveModulesRoot: resolve(__dirname, 'src'),
      },
      treeshake: {
        moduleSideEffects: true
      }
    }
  },

  // 플러그인 설정
  plugins: [
    // `css` 템플릿 안 주석은 문자열이라 번들러가 지우지 못한다 — 설계 메모가 모든 소비자 번들에 실렸다.
    stripCssComments(),
    dts({
      include: ["src/**/*"]
    }),
    copy({
      targets: [
        {
          src: 'src/assets/styles/*.css',
          dest: 'styles',
          rename: { stripBase: true }
        }
      ]
    }),
    glob(),
    react({
      input: 'src/components',
      output: 'react',
    }),
    // 빌드 완료 후 불필요한 산출물 정리
    {
      name: 'vite:build-cleanup',
      closeBundle() {
        const outDir = resolve(__dirname, 'dist');
        // Vite 8(Rolldown)이 CSS import를 자동 추출하여 생성하는 파일 제거
        rmSync(resolve(outDir, 'components.css'), { force: true });
      }
    }
  ]
});
