// Temporary recovery verifier. Run from the EUI repository root before building.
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
  "ensemble-ui/CHANGELOG.md": "b5c6333fca2f2eddb8ee5082290beef5ae0829a6f56e18e47b4dec3d088fbb97",
  "ensemble-ui/dist/metadata/manifest.json": "199ea9ab2aefa68964c7d3163cf9571c020a6205b0cacd489519eaf0328902ad",
  "ensemble-ui/docs/METADATA-CONSUMER.md": "19bf156aae744918648b15a03f11f5bd0271fc4a31a66f25b7020c71b1eae14a",
  "ensemble-ui/docs/OVERDRIVE-PHASE-10-REPORT.md": "41e8028d263e5bf05810bf37e420b37c6726eaf5176faa71aaefc3a068bb27f0",
  "ensemble-ui/docs/QA-INFRASTRUCTURE.md": "588e0f8b80c5d4e69ccc37dc67a6557262bd45a8be38787892cabbf30292a5e1",
  "ensemble-ui/package-lock.json": "d2cb241643a13cc129550ae4bf3157d84ca15aeac56885dccc6aab2b6ce23f2c",
  "ensemble-ui/package.json": "7e1a6eda53b894a7714d92fc26524809f1eb5a0358206a9a01fe6cd56024731b",
  "ensemble-ui/scripts/README.md": "15be5ff70a298c829f747bf5d8e16123ac247fe2151ec28abe57d54a469cb62c",
  "ensemble-ui/scripts/audit-qa.mjs": "0c5db8f0eda5256723b085ba86804cb960b8580f528d7ee6b399e65cea69c771",
  "ensemble-ui/scripts/framework/native-fixture.mjs": "300584b42d390ab8ddbd3cfab1cd84fc7b52aa8b4e517339a77202a1a6dc1673",
  "ensemble-ui/scripts/framework/review.mjs": "2383788412377a214809a52de151910ad2c6024d55f9f8166796ef2f9d060d6d",
  "ensemble-ui/scripts/framework/upgrade-fixture.mjs": "331aee36f387f2622b22e6067020e33e1707159208d84045fc41a58163cf892f",
  "ensemble-ui/scripts/qa/deadline.mjs": "92cd84c9092c298b77aac2ee2424a2c876a707a412effe68e7220ac28df01266",
  "ensemble-ui/scripts/qa/inventory.mjs": "2402b932e6381168a04d0710c25ef30a4ab4fc3879093c9a726bc1b813d7315e",
  "ensemble-ui/scripts/qa/policy.json": "3eb0ff66a1c5d2714dc5bdb1dda33b81b60cbeeaf3f3f7568e5c6d8980cfe0b9",
  "ensemble-ui/scripts/qa/reporter.mjs": "1c536265759c4d9be4308ee1462c8debe799dbd46ec6d76047adb2be20be92d8",
  "ensemble-ui/scripts/qa/results.mjs": "789f018ae682530799431519606940dafe79f7938fefaa48074fb2d88b9af5fb",
  "ensemble-ui/scripts/qa/run-node-tests.mjs": "e9cef6d31d5a57556261c9c7e6e5057ba220ffdda61d628fc9a27b59ab9d2d14",
  "ensemble-ui/scripts/test-angular-wrappers.mjs": "ae516a62cd6fe64d6ba20aa6cf7c78f4f415a442c392a3010fa66db7465d0158",
  "ensemble-ui/scripts/test-browser-upgrade.mjs": "3cb7c8d4a7ded4436443d4c71fa95305b4961e5e6c4d74095e48b0fe29cac239",
  "ensemble-ui/scripts/test-frameworks.mjs": "b4afca7d916821820c3a46d1eab05c0f227e44d28442ba087603dc4ab2a5baed",
  "ensemble-ui/scripts/test-native-contracts-browser.mjs": "75f31e1a533caadea7cd038c46275fae10bd97735d4e413df2ed63e1dc0a03ec",
  "ensemble-ui/scripts/tests/css-isolation.test.mjs": "5720ec953190f0c23c7a2ad9fcc604b361884717720607a4de9a91244f7d3e4a",
  "ensemble-ui/scripts/tests/framework-review.test.mjs": "533eda342bff08773cf531244c0304845ce85ef22767c91745d2f961bd3e0c98",
  "ensemble-ui/scripts/tests/helpers/component-source.mjs": "b66b91481c93a95ead58413e86a59a77b485d53c3f0951747739c6e9e3d37a94",
  "ensemble-ui/scripts/tests/qa-infrastructure.test.mjs": "bb206cfe6b5e32d39d79100460199ba24e161cb287b45ed0300e676d117f4251",
  "ensemble-ui/scripts/tests/selection-accessibility.test.mjs": "3db2bad83dba3bbfb53b24468f7ae8440973c704a9dfefea9599c37baf10da81",
  "ensemble-ui/scripts/tests/token-style-reference.test.mjs": "948dda49703ae3308d881579c40a7cb9d06619242b0c818b13d9dd93b0fbaede",
  "ensemble-ui/scripts/tests/ui-regressions.test.mjs": "d71f2a0d96ebf81e09d76a09e760eae705b5dfa1ffc93663ae09b996c1d6fd24",
  "ensemble-ui/src/components/calendars/calendars.scss": "333c0ba3038020d81ac31c1a26faa934b10ed88ccc90c5245ccbcd6401e69773",
  "ensemble-ui/src/components/chips/chips.scss": "80da37c0426a25254371668b446883c82b3262097206da7e7837e0c4e2757b6e",
  "ensemble-ui/src/components/chips/chips.tsx": "8e50f4e72ae03ce5e71a8a774daebeb3b833ce789a924612be6b936b82ddc701",
  "ensemble-ui/src/components/datepicker/datepicker.scss": "fbb393c654ce5a9251cdcc69ccfbe24ed535f05dac48136d0320e79287711b32",
  "ensemble-ui/src/components/datepicker/datepicker.tsx": "3d6f2dfe59dfb0db8ee0b2e41bbf4ae50cfc60a37819e081b989d99bbf280a5f",
  "ensemble-ui/src/components/textarea/textarea.scss": "f69cec7361544c3d3a62c37938127979ddc7d0feedca718fc4aabf819e845c7f",
  "ensemble-vue/src/pages/calendar.vue": "539506f4272ba7eaa8260e849cea84b18df384cdbd4f047aa3903d7536bc4f9a",
  "ensemble-vue/src/pages/feed.vue": "2718dcdebb43992af4d27773205e7d7295158fc9688bb1bb09b0d5a7be9788b6"
};
const root = process.cwd();
const failures = [];
for (const [file, hash] of Object.entries(expected)) {
  try {
    const actual = createHash('sha256').update(readFileSync(join(root,file))).digest('hex');
    if (actual !== hash) failures.push(`DIFFERENT: ${file}`);
  } catch (error) { failures.push(`${error.code ?? 'ERROR'}: ${file}`); }
}
if (failures.length) {
  console.error(failures.join('\n'));
  console.error(`Recovery incomplete: ${failures.length} of ${Object.keys(expected).length} files missing or changed. Check root, extraction and local edits. Do not build until reconciled.`);
  process.exitCode = 1;
} else {
  console.log(`Recovery verified: ${Object.keys(expected).length}/${Object.keys(expected).length} files match the v0.0.99 consolidated release.`);
  console.log('Package, lockfile, generated metadata, QA helpers and both hotfixes match. This is a file-integrity check, not a runtime test.');
}
