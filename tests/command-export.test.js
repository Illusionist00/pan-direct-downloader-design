import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

import {
  formatAria2cCommands,
  formatCurlCommands,
  formatDirectLinks
} from "../src/engines/command-export.js";

function entry(overrides = {}) {
  return {
    downloadUrl: "https://dl.drive.quark.cn/file?auth_key=a&fid=1",
    headers: {
      "User-Agent": "Quark Cloud Drive",
      Referer: "https://pan.quark.cn/"
    },
    name: "药神 海报.jpg",
    relativePath: "我不是药神/剧照/药神 海报.jpg",
    ...overrides
  };
}

function parsePowerShellArguments(command, functionName) {
  const script = [
    "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)",
    "$ErrorActionPreference = 'Stop'",
    `function ${functionName} { ConvertTo-Json -Compress -InputObject @($args) }`,
    command
  ].join("\n");
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  const result = spawnSync(
    "powershell.exe",
    ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
    { encoding: "utf8" }
  );
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout.trim());
}

test("direct-link export keeps input order and writes one URL per line", () => {
  const text = formatDirectLinks([
    entry({ downloadUrl: "https://dl.drive.quark.cn/first?x=1" }),
    entry({ downloadUrl: "https://download.quark.cn/second?x=2" })
  ]);

  assert.equal(
    text,
    "https://dl.drive.quark.cn/first?x=1\nhttps://download.quark.cn/second?x=2"
  );
});

test("Windows cURL export quotes URLs, sanitizes paths, and emits headers", () => {
  const text = formatCurlCommands([
    entry({
      downloadUrl: "https://dl.drive.quark.cn/file?name=a%20b&token=1",
      relativePath: '我不是药神/CON/海报"最终版.jpg'
    })
  ], { platform: "windows" });

  assert.equal(
    text,
    "curl.exe -L -C - --create-dirs 'https://dl.drive.quark.cn/file?name=a%20b&token=1' -o '我不是药神/CON_/海报_最终版.jpg' -H 'User-Agent: Quark Cloud Drive' -H 'Referer: https://pan.quark.cn/'"
  );
});

test("Windows cURL export passes shell expansion characters as literal filename text", () => {
  const relativePath = "分享/$(Write-Output injected)-`whoami`-%TEMP%-!BANG!-director's.txt";
  const command = formatCurlCommands([
    entry({ headers: null, relativePath })
  ], { platform: "windows" });
  const args = parsePowerShellArguments(command, "curl.exe");

  assert.equal(args[args.indexOf("-o") + 1], relativePath);
});

test("POSIX cURL export safely quotes apostrophes in output paths and headers", () => {
  const text = formatCurlCommands([
    entry({
      headers: { "X-Label": "director's cut" },
      relativePath: "电影/导演's cut.mp4"
    })
  ], { platform: "posix" });

  assert.equal(
    text,
    "curl -L -C - --create-dirs 'https://dl.drive.quark.cn/file?auth_key=a&fid=1' -o '电影/导演'\"'\"'s cut.mp4' -H 'X-Label: director'\"'\"'s cut'"
  );
});

test("aria2c export splits a nested save path into dir and out", () => {
  const text = formatAria2cCommands([entry()]);

  assert.equal(
    text,
    "aria2c 'https://dl.drive.quark.cn/file?auth_key=a&fid=1' --dir '我不是药神/剧照' --out '药神 海报.jpg' --header 'User-Agent: Quark Cloud Drive' --header 'Referer: https://pan.quark.cn/'"
  );
});

test("aria2c export omits dir for a top-level file", () => {
  const text = formatAria2cCommands([
    entry({ headers: null, relativePath: "readme.txt" })
  ]);

  assert.equal(
    text,
    "aria2c 'https://dl.drive.quark.cn/file?auth_key=a&fid=1' --out 'readme.txt'"
  );
});

test("aria2c export passes shell expansion characters as literal filename text", () => {
  const filename = "$(Write-Output injected)-`whoami`-%TEMP%-!BANG!-director's.txt";
  const command = formatAria2cCommands([
    entry({ headers: null, relativePath: `分享/${filename}` })
  ]);
  const args = parsePowerShellArguments(command, "aria2c");

  assert.equal(args[args.indexOf("--dir") + 1], "分享");
  assert.equal(args[args.indexOf("--out") + 1], filename);
});

test("command export rejects a non-HTTPS download URL", () => {
  assert.throws(
    () => formatDirectLinks([entry({ downloadUrl: "http://example.com/file" })]),
    /HTTPS/
  );
});
