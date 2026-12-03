// 빌드: node tools/build.mjs        → dist/heartbeat.html, dist/heartbeat-smash.html (파일 하나씩. 몸은 브라우저가 그 자리에서 계산)
//       node tools/build.mjs site   → site/ (대전판), site/smash/ (스매쉬판). 미리 구운 몸 data/*.json은 site/d/ 하나를 같이 쓴다. 먼저 npm run bake
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'),
  src = (f) => path.join(root, 'src', f);
const mode = process.argv[2] === 'site' ? 'site' : 'file';
// 몸을 어디서 가져올지만 다르다: 파일판은 웹 워커가 계산(bodies.live.js), 웹판은 구워 둔 파일을 받는다(bodies.data.js)
const bodies = {
  name: 'bodies',
  setup(b) {
    b.onResolve({ filter: /^\.\.?\/bodies\.js$/ }, () => ({
      path: src(mode === 'site' ? 'bodies.data.js' : 'bodies.live.js'),
    }));
  },
};
const bundle = async (entry, format, plugins = []) =>
  (
    await esbuild.build({
      entryPoints: [src(entry)],
      bundle: true,
      format,
      minify: true,
      write: false,
      loader: { '.json': 'json' },
      plugins,
      logLevel: 'warning',
    })
  ).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
// 두 게임: 1대1 대전(src/), 밖으로 날려 보내는 난전 스매쉬(src/smash/). 캐릭터·동작·소리·이펙트는 같이 쓴다
const GAMES = [
  { html: 'index.html', entry: 'game.js', file: 'heartbeat.html', dir: '' },
  { html: 'smash/index.html', entry: 'smash/game.js', file: 'heartbeat-smash.html', dir: 'smash' },
];
if (mode === 'file') {
  const worker = await bundle('worker.js', 'iife');
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  for (const g of GAMES) {
    const html = fs.readFileSync(src(g.html), 'utf8'),
      game = await bundle(g.entry, 'esm', [bodies]);
    const out = html.replace(
      '<script type="module">/*BUNDLE*/</script>',
      () => `<script id="wsrc" type="text/js-worker">${worker}</script>\n<script type="module">${game}</script>`,
    );
    fs.writeFileSync(path.join(root, 'dist', g.file), out);
    console.log('dist/' + g.file, ((out.length / 1024) | 0) + ' KB');
  }
} else {
  const data = path.join(root, 'data'),
    site = path.join(root, 'site');
  if (!fs.existsSync(data)) {
    console.error('data/ 가 없어요. 먼저 npm run bake');
    process.exit(1);
  }
  fs.rmSync(site, { recursive: true, force: true });
  fs.mkdirSync(path.join(site, 'd'), { recursive: true });
  for (const g of GAMES) {
    const html = fs.readFileSync(src(g.html), 'utf8'),
      game = await bundle(g.entry, 'esm', [bodies]);
    fs.mkdirSync(path.join(site, g.dir), { recursive: true });
    fs.writeFileSync(
      path.join(site, g.dir, 'index.html'),
      html.replace('/*BUNDLE*/', () => game),
    );
  }
  for (const f of fs.readdirSync(data)) fs.copyFileSync(path.join(data, f), path.join(site, 'd', f));
  fs.writeFileSync(path.join(site, '_headers'), '/d/*\n  Cache-Control: public, max-age=86400\n');
  console.log(
    'site/ ready:',
    fs.readdirSync(path.join(site, 'd')).length,
    'bodies, games:',
    GAMES.map((g) => '/' + g.dir).join(' '),
  );
}
