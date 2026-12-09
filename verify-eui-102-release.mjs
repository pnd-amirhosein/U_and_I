// Run from the EUI repository root before building. Read-only release verifier.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const expected = {
  "ensemble-angular-web/angular.json": "eca7dafdef4059e3b8644dc5101cd0e995e2fb6a59787fc5d71f66a615ee6f9d",
  "ensemble-angular/angular.json": "68e85b4138bdf0b8121b7bffe7d208e172a357b09fa6f94a562fb87124b3c1ec",
  "ensemble-angular/src/app/calendar.component.ts": "62fc6bb8a17a2e132bff1b1254b716365d0c0e030c4937a2421053687481facf",
  "ensemble-angular/src/app/feed.component.ts": "8e4511afa84d4b3b87e594c08344068827951980b5f52f2ff84bdcf6ffb32074",
  "ensemble-angular/src/app/wrapper-contracts.spec.ts": "b6c2fee109935f7db5c136d0d8159a818966394c4d3db4cf30181a76bdc18c61",
  "ensemble-react/src/pages/calendar.tsx": "a304b87b18d84978d705fbcf39a9532ffa564a6a6f9da26f37cb66de7d073c01",
  "ensemble-react/src/pages/feed.tsx": "166d2325dda4453003962863421e8694c3a844cb4b1f6e825f5e03a6751fea23",
  "ensemble-ui/CHANGELOG.md": "af28159a2cb8b293f8221fcb219b4c94c405eb4aca91fd8d129527d4c66cb0d1",
  "ensemble-ui/dist/metadata/manifest.json": "4e564dd0c7d1a29b704cc18dff45607848cd9e158d56b0156c9d69c80a22d044",
  "ensemble-ui/docs/API-CONVENTIONS.md": "82d79eacd4f540935c7b8c7110253415ab12823bf910f19bb1367c7b02ab00ec",
  "ensemble-ui/docs/COMPILED-INTEGRATION.md": "133c9ec9c4f8678ccb58aa07b2c77e772db82e0f50aafba4cc7102a7def4645f",
  "ensemble-ui/docs/CROSS-BROWSER-COMPATIBILITY.md": "446e1660161be2963934702ea9c202fc71c5324595592a0115611819604b6d83",
  "ensemble-ui/docs/END-TO-END-TESTING.md": "46cbda1196601ea1f6bbad3202135a0ab7c7b8f0d34b1bcd24ab6e530365144d",
  "ensemble-ui/docs/METADATA-CONSUMER.md": "16f52f4e1115b323791b1d644381b06e0e73a544450c9e5c8cff968413ec9a01",
  "ensemble-ui/docs/OVERDRIVE-PHASE-10-REPORT.md": "41e8028d263e5bf05810bf37e420b37c6726eaf5176faa71aaefc3a068bb27f0",
  "ensemble-ui/docs/QA-INFRASTRUCTURE.md": "995ca7eb3b8b0ce6ded3430e65347baa6a5171f7b3163dd76d46d981d4b21054",
  "ensemble-ui/package-lock.json": "25cb2911ce9ec195fc1ac9944075c99804f052b132582d5811691188358cd265",
  "ensemble-ui/package.json": "52ffbf6b2327346b8faa629c2c1f5119fd2e69301821f25f70ecb4389d183cdd",
  "ensemble-ui/packages/core/utils/helpers/nativeAttributes.ts": "10054541aa89528ae1680ec6c41bcc3bec9a132a857543a221fbf2dbdb200d00",
  "ensemble-ui/scripts/README.md": "cab9d87e71f6a106c3e699ab10d735ad6b354a65634e30fb346f203bcfd2fec6",
  "ensemble-ui/scripts/audit-qa.mjs": "0c5db8f0eda5256723b085ba86804cb960b8580f528d7ee6b399e65cea69c771",
  "ensemble-ui/scripts/framework/native-fixture.mjs": "64bb91badba4a62e6ebc8bde88607ff22d0633ed4ac0d3a6176e0801f897102a",
  "ensemble-ui/scripts/framework/review.mjs": "76e923a9b86dc2d734cf9834ef5ffc0c48aeb32b9ae8cf2ffa8d0fe7ea9e2b5e",
  "ensemble-ui/scripts/framework/upgrade-fixture.mjs": "331aee36f387f2622b22e6067020e33e1707159208d84045fc41a58163cf892f",
  "ensemble-ui/scripts/qa/browser-adapter.mjs": "621828f3ca228eea43181a57d1c3473bac80529d4f6ac4326efb46127ff971aa",
  "ensemble-ui/scripts/qa/browser-build.mjs": "0e5dafb98d41a8738668138640007e6961649f392cfac1e536270c03df9637fb",
  "ensemble-ui/scripts/qa/browser-matrix-report.mjs": "769afaec765ba3f7184fd41e2be940505c310ce5774f280e81333cd1b8381a94",
  "ensemble-ui/scripts/qa/compiled-fixture.mjs": "3300a80226654678a05eac3c513072807273f4b7c3732a79a7ee8935f82ec954",
  "ensemble-ui/scripts/qa/compiled-plan.mjs": "5d25d937db8a478c098e7edfc3279fcbca585c7bfa1bb8d6491457f48a89eda4",
  "ensemble-ui/scripts/qa/compiled-report.mjs": "c932b4e28c1a6428328719e5915fe67a1a2507636534e669a09bb862ee1041dd",
  "ensemble-ui/scripts/qa/deadline.mjs": "92cd84c9092c298b77aac2ee2424a2c876a707a412effe68e7220ac28df01266",
  "ensemble-ui/scripts/qa/e2e-fixture.mjs": "f8a28dc65bce751d709a1909bcc22b108976e08a1501b98b4f6f3b63fe2c4c2d",
  "ensemble-ui/scripts/qa/e2e-plan.mjs": "33a6ec0c6b4a88cb4876068bccb92ccc5296cc3ae555613682d795cb32151ee0",
  "ensemble-ui/scripts/qa/e2e-report.mjs": "5a22eff2fda4ee0e08e9d8d9cc04bd7f034e99461db1eda01485deb6b34197ee",
  "ensemble-ui/scripts/qa/inventory.mjs": "f994f96d8f932c4f75e2a9aec361bd404e86b3bbd3d513af5216eb883eef1212",
  "ensemble-ui/scripts/qa/policy.json": "fd831045a6f8e77357055d74db15ce87bb769788df2e29382e50884101c5ac91",
  "ensemble-ui/scripts/qa/reporter.mjs": "1c536265759c4d9be4308ee1462c8debe799dbd46ec6d76047adb2be20be92d8",
  "ensemble-ui/scripts/qa/results.mjs": "789f018ae682530799431519606940dafe79f7938fefaa48074fb2d88b9af5fb",
  "ensemble-ui/scripts/qa/run-node-tests.mjs": "e9cef6d31d5a57556261c9c7e6e5057ba220ffdda61d628fc9a27b59ab9d2d14",
  "ensemble-ui/scripts/test-angular-wrappers.mjs": "ae516a62cd6fe64d6ba20aa6cf7c78f4f415a442c392a3010fa66db7465d0158",
  "ensemble-ui/scripts/test-browser-matrix.mjs": "a187bd76c76acfeb23099750d59e82e8f1ac3c3f721b20ab9d4d9e8d15208c03",
  "ensemble-ui/scripts/test-browser-upgrade.mjs": "3cb7c8d4a7ded4436443d4c71fa95305b4961e5e6c4d74095e48b0fe29cac239",
  "ensemble-ui/scripts/test-compiled-components-browser.mjs": "a2d79eb45b22cb14e4ef543e3b75287585262a470f5bc25585c101d4fa7548ab",
  "ensemble-ui/scripts/test-e2e-browser.mjs": "b43401aefdea956d83fb4720ecc46ea21d46ae4fa5451953cf220707f41df9ee",
  "ensemble-ui/scripts/test-frameworks.mjs": "637dcfbed50365223603ccb0235c41efc1bb14a5417c7ed882378d96cac80270",
  "ensemble-ui/scripts/test-native-contracts-browser.mjs": "4c138d3b05cf9a558d3c829cbd3e7dd7414652bc61f13e249c66d5156b87723e",
  "ensemble-ui/scripts/tests/browser-matrix.test.mjs": "4e626685982b2cf1dc47a95fbecb4916b110b3aa1f1584e5c472ce83fa4f183e",
  "ensemble-ui/scripts/tests/compiled-integration.test.mjs": "a96cfca600612ab9a5711f4ee78ab2f1e2d6b1df537428b35cbd9e9432862920",
  "ensemble-ui/scripts/tests/css-isolation.test.mjs": "3f9995eb5cab979088cb431f264f2ea160990702918fa6fdb2388c988288db11",
  "ensemble-ui/scripts/tests/e2e-integration.test.mjs": "9fe9b5337372a75222b55491b0686afbec5f326a7783c1c49fab980189f96533",
  "ensemble-ui/scripts/tests/framework-review.test.mjs": "8d4ce0d1926af15eed372db35890a94c73214fc2b599ce69370d14f9ae32f71b",
  "ensemble-ui/scripts/tests/helpers/component-source.mjs": "b66b91481c93a95ead58413e86a59a77b485d53c3f0951747739c6e9e3d37a94",
  "ensemble-ui/scripts/tests/native-attributes.test.ts": "3ff3824f7d2a9342946eaa65a7bf3d8963e8a9728a5c880fdc1df57c9988a4fb",
  "ensemble-ui/scripts/tests/native-forms.test.mjs": "62c4a4dec99f6f00a78828474c979826252f199262ea7af2caa6febbf807525f",
  "ensemble-ui/scripts/tests/navigation-hardening.test.mjs": "4d77ae298a9189ff1825bed85eac923a69f5ffe8f900c930ed303dbe4fea1f44",
  "ensemble-ui/scripts/tests/qa-infrastructure.test.mjs": "bb206cfe6b5e32d39d79100460199ba24e161cb287b45ed0300e676d117f4251",
  "ensemble-ui/scripts/tests/selection-accessibility.test.mjs": "3db2bad83dba3bbfb53b24468f7ae8440973c704a9dfefea9599c37baf10da81",
  "ensemble-ui/scripts/tests/token-style-reference.test.mjs": "948dda49703ae3308d881579c40a7cb9d06619242b0c818b13d9dd93b0fbaede",
  "ensemble-ui/scripts/tests/ui-regressions.test.mjs": "15f57c3409bf05080327269762ec7ebe2e1cbd49abc854082667280e13be91c8",
  "ensemble-ui/scripts/verify-browser-build.mjs": "81831f8f5495a4882026d1d66c84165661a8043d521390fae2b15718e2b4eb12",
  "ensemble-ui/src/components/calendars/calendars.scss": "333c0ba3038020d81ac31c1a26faa934b10ed88ccc90c5245ccbcd6401e69773",
  "ensemble-ui/src/components/chips/chips.scss": "80da37c0426a25254371668b446883c82b3262097206da7e7837e0c4e2757b6e",
  "ensemble-ui/src/components/chips/chips.tsx": "8e50f4e72ae03ce5e71a8a774daebeb3b833ce789a924612be6b936b82ddc701",
  "ensemble-ui/src/components/datepicker/datepicker.scss": "fbb393c654ce5a9251cdcc69ccfbe24ed535f05dac48136d0320e79287711b32",
  "ensemble-ui/src/components/datepicker/datepicker.tsx": "9a8de3f600383d163953e9495207ea9a6424a3cda931cb88e40712334695c16e",
  "ensemble-ui/src/components/side-nav/side-nav.tsx": "351119b7112805caa3241298955e307404a6bceb2d5d850fab83043bf041a9fe",
  "ensemble-ui/src/components/textarea/textarea.scss": "f69cec7361544c3d3a62c37938127979ddc7d0feedca718fc4aabf819e845c7f",
  "ensemble-vue/src/pages/calendar.vue": "539506f4272ba7eaa8260e849cea84b18df384cdbd4f047aa3903d7536bc4f9a",
  "ensemble-vue/src/pages/feed.vue": "2718dcdebb43992af4d27773205e7d7295158fc9688bb1bb09b0d5a7be9788b6"
};
const root = process.cwd(), failures=[];
for(const [path,digest] of Object.entries(expected)) {
  try { const actual=createHash('sha256').update(readFileSync(join(root,path))).digest('hex');if(actual!==digest)failures.push(`${path}: unexpected bytes`); }
  catch(e){failures.push(`${path}: ${e.code??e.message}`);}
}
try {
  const read=p=>JSON.parse(readFileSync(join(root,'ensemble-ui',p),'utf8'));
  const pkg=read('package.json'),lock=read('package-lock.json'),manifest=read('dist/metadata/manifest.json');
  if([pkg.version,lock.version,lock.packages?.['']?.version,manifest.packageVersion].some(v=>v!=='0.0.102'))failures.push('Package, lockfile and metadata versions must all be 0.0.102');
}catch(e){failures.push(`Version check: ${e.message}`);}
if(failures.length){console.error(`Release verification failed (${failures.length}):\n${failures.join('\n')}`);process.exitCode=1;}
else console.log(`Release verified: ${Object.keys(expected).length}/${Object.keys(expected).length} files match the cumulative v0.0.102 release.\nPackage, lockfile and metadata versions agree. File integrity only; runtime still requires a fresh build.`);
