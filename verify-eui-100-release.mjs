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
  "ensemble-ui/CHANGELOG.md": "4e4a6dea91501ceb19aeef18ed7f4172c51c42f5e558f63ea9a6c86be868a209",
  "ensemble-ui/dist/metadata/manifest.json": "8a18446e7648a31ab0bcf38155fcc245734cef6d93987e34dc7cc0eaf230a2fb",
  "ensemble-ui/docs/COMPILED-INTEGRATION.md": "340cf8d7a5b310e88f1a41a27d22ce7df314faef24d12eee1a5dddbca9bd9eff",
  "ensemble-ui/docs/METADATA-CONSUMER.md": "cdea2f68a76153685139121d122652eb02556ddb2006a6791e97384cf29adf24",
  "ensemble-ui/docs/OVERDRIVE-PHASE-10-REPORT.md": "41e8028d263e5bf05810bf37e420b37c6726eaf5176faa71aaefc3a068bb27f0",
  "ensemble-ui/docs/QA-INFRASTRUCTURE.md": "995ca7eb3b8b0ce6ded3430e65347baa6a5171f7b3163dd76d46d981d4b21054",
  "ensemble-ui/package-lock.json": "4c9d0f8b849d53101c0bbc20eae431eea88cbaa19a535076cf34decf48526bd0",
  "ensemble-ui/package.json": "6278c437f07629b30966c72e31c18715088f8a58b24a570dd1734188ad4f550a",
  "ensemble-ui/scripts/README.md": "e3b41fb8c1d2b6d2f0cb0ada3de903d90aca2570a9a889104b21f87457335691",
  "ensemble-ui/scripts/audit-qa.mjs": "0c5db8f0eda5256723b085ba86804cb960b8580f528d7ee6b399e65cea69c771",
  "ensemble-ui/scripts/framework/native-fixture.mjs": "300584b42d390ab8ddbd3cfab1cd84fc7b52aa8b4e517339a77202a1a6dc1673",
  "ensemble-ui/scripts/framework/review.mjs": "7b4d0aa254ebee08298e2a356bf0a020bcae78229c7927719e677d46fa3e5a30",
  "ensemble-ui/scripts/framework/upgrade-fixture.mjs": "331aee36f387f2622b22e6067020e33e1707159208d84045fc41a58163cf892f",
  "ensemble-ui/scripts/qa/compiled-fixture.mjs": "560d2e2dea0b132ad69ccdb961911ce6ef5c999afe798223835c3a2b41c035a0",
  "ensemble-ui/scripts/qa/compiled-plan.mjs": "5d25d937db8a478c098e7edfc3279fcbca585c7bfa1bb8d6491457f48a89eda4",
  "ensemble-ui/scripts/qa/compiled-report.mjs": "83c61fd25670eb0704d52e789ff36ae93e9538ea69a1b33d46509841bc911fc6",
  "ensemble-ui/scripts/qa/deadline.mjs": "92cd84c9092c298b77aac2ee2424a2c876a707a412effe68e7220ac28df01266",
  "ensemble-ui/scripts/qa/inventory.mjs": "85ae761104060d6468343b0ab070e829518e27659fbf7e1a1bd720bd47f1095e",
  "ensemble-ui/scripts/qa/policy.json": "7006699aaaa3fda63d455eafe2ec419d53ab2927af559f1da8ce2f0109b6149f",
  "ensemble-ui/scripts/qa/reporter.mjs": "1c536265759c4d9be4308ee1462c8debe799dbd46ec6d76047adb2be20be92d8",
  "ensemble-ui/scripts/qa/results.mjs": "789f018ae682530799431519606940dafe79f7938fefaa48074fb2d88b9af5fb",
  "ensemble-ui/scripts/qa/run-node-tests.mjs": "e9cef6d31d5a57556261c9c7e6e5057ba220ffdda61d628fc9a27b59ab9d2d14",
  "ensemble-ui/scripts/test-angular-wrappers.mjs": "ae516a62cd6fe64d6ba20aa6cf7c78f4f415a442c392a3010fa66db7465d0158",
  "ensemble-ui/scripts/test-browser-upgrade.mjs": "3cb7c8d4a7ded4436443d4c71fa95305b4961e5e6c4d74095e48b0fe29cac239",
  "ensemble-ui/scripts/test-compiled-components-browser.mjs": "c09787b71c6a56e733671573388b9b03bed89601cd31dd75f901bedee7b19557",
  "ensemble-ui/scripts/test-frameworks.mjs": "637dcfbed50365223603ccb0235c41efc1bb14a5417c7ed882378d96cac80270",
  "ensemble-ui/scripts/test-native-contracts-browser.mjs": "75f31e1a533caadea7cd038c46275fae10bd97735d4e413df2ed63e1dc0a03ec",
  "ensemble-ui/scripts/tests/compiled-integration.test.mjs": "8eb632e7a516f890fa3366e639c39cb1085e0072bcbf13728df5318f06430c9b",
  "ensemble-ui/scripts/tests/css-isolation.test.mjs": "5720ec953190f0c23c7a2ad9fcc604b361884717720607a4de9a91244f7d3e4a",
  "ensemble-ui/scripts/tests/framework-review.test.mjs": "b61916ed05a598871e63ff2b6ac73a86f340502f43b003cc4d0a10f715a4a446",
  "ensemble-ui/scripts/tests/helpers/component-source.mjs": "b66b91481c93a95ead58413e86a59a77b485d53c3f0951747739c6e9e3d37a94",
  "ensemble-ui/scripts/tests/navigation-hardening.test.mjs": "4d77ae298a9189ff1825bed85eac923a69f5ffe8f900c930ed303dbe4fea1f44",
  "ensemble-ui/scripts/tests/qa-infrastructure.test.mjs": "bb206cfe6b5e32d39d79100460199ba24e161cb287b45ed0300e676d117f4251",
  "ensemble-ui/scripts/tests/selection-accessibility.test.mjs": "3db2bad83dba3bbfb53b24468f7ae8440973c704a9dfefea9599c37baf10da81",
  "ensemble-ui/scripts/tests/token-style-reference.test.mjs": "948dda49703ae3308d881579c40a7cb9d06619242b0c818b13d9dd93b0fbaede",
  "ensemble-ui/scripts/tests/ui-regressions.test.mjs": "d71f2a0d96ebf81e09d76a09e760eae705b5dfa1ffc93663ae09b996c1d6fd24",
  "ensemble-ui/src/components/calendars/calendars.scss": "333c0ba3038020d81ac31c1a26faa934b10ed88ccc90c5245ccbcd6401e69773",
  "ensemble-ui/src/components/chips/chips.scss": "80da37c0426a25254371668b446883c82b3262097206da7e7837e0c4e2757b6e",
  "ensemble-ui/src/components/chips/chips.tsx": "8e50f4e72ae03ce5e71a8a774daebeb3b833ce789a924612be6b936b82ddc701",
  "ensemble-ui/src/components/datepicker/datepicker.scss": "fbb393c654ce5a9251cdcc69ccfbe24ed535f05dac48136d0320e79287711b32",
  "ensemble-ui/src/components/datepicker/datepicker.tsx": "3d6f2dfe59dfb0db8ee0b2e41bbf4ae50cfc60a37819e081b989d99bbf280a5f",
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
  if([pkg.version,lock.version,lock.packages?.['']?.version,manifest.packageVersion].some(v=>v!=='0.0.100'))failures.push('Package, lockfile and metadata versions must all be 0.0.100');
}catch(e){failures.push(`Version check: ${e.message}`);}
if(failures.length){console.error(`Release verification failed (${failures.length}):\n${failures.join('\n')}`);process.exitCode=1;}
else console.log(`Release verified: ${Object.keys(expected).length}/${Object.keys(expected).length} files match the corrected cumulative v0.0.100 release.\nPackage, lockfile and metadata versions agree. File integrity only; runtime still requires a fresh build.`);
