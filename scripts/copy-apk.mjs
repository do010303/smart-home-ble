// Chép APK vừa build ra dist/HomeMesh-<phiên bản>-debug.apk cho dễ tìm.
import { copyFile, mkdir, readFile } from 'node:fs/promises';

const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const from = new URL('../android/app/build/outputs/apk/debug/app-debug.apk', import.meta.url);
await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
const to = new URL(`../dist/HomeMesh-${version}-debug.apk`, import.meta.url);
await copyFile(from, to);
console.log(`APK: dist/HomeMesh-${version}-debug.apk`);
