import assert from "node:assert/strict";
import test from "node:test";

import {
  buildIdmMessage,
  isIdmAcknowledgement,
  normalizeIdmClientId
} from "../src/engines/idm-protocol.js";

function field(key, value) {
  const text = String(value);
  return `${key}=${Buffer.byteLength(text, "utf8")}:${text}`;
}

test("normalizes one positive decimal IDM client identifier", () => {
  assert.equal(normalizeIdmClientId(" 18423 "), "18423");
  assert.equal(normalizeIdmClientId("001"), "001");
});

test("rejects missing, zero, signed, decimal, and path-like client identifiers", () => {
  for (const value of ["", "0", "-1", "+1", "1.5", "1/../../admin", "1?seq=9"]) {
    assert.throws(
      () => normalizeIdmClientId(value),
      (error) => error.code === "IDM_CLIENT_ID_INVALID"
    );
  }
});

test("builds the IDM message with UTF-8 lengths and a trailing header newline", () => {
  const link = "https://download.quark.cn/movie.mp4?auth=one";
  const filename = "药神 预告.mp4";
  const headersText = [
    "User-Agent: QuarkCloudDrive/3.31.0",
    "Referer: https://pan.quark.cn/",
    "Cookie: nick=药神",
    ""
  ].join("\n");

  const result = buildIdmMessage({
    sequence: 7,
    timestamp: 1_700_000_000_123,
    link,
    filename,
    filesize: 2_571_985_844,
    sourceOrigin: "https://pan.quark.cn",
    headers: {
      "User-Agent": "QuarkCloudDrive/3.31.0",
      Referer: "https://pan.quark.cn/",
      Cookie: "nick=药神"
    }
  });

  assert.equal(
    result,
    [
      "MSG#7#13#1#10241:1007:0:1700000000123:0:1:2:2571985844:0,",
      field(4, "MP4"),
      ",",
      field(6, link),
      ",",
      field(7, "https://pan.quark.cn"),
      ",",
      field(11, headersText),
      ",",
      field(100, filename),
      ",",
      field(122, "4"),
      ";"
    ].join("")
  );
  assert.match(result, /100=17:药神 预告\.mp4/);
  assert.match(result, /Cookie: nick=药神\n,100=/);
});

test("uses an empty extension and still emits one newline for empty headers", () => {
  const result = buildIdmMessage({
    sequence: 1,
    timestamp: 2,
    link: "https://download.quark.cn/file",
    filename: "README",
    filesize: 0,
    sourceOrigin: "https://pan.quark.cn",
    headers: {}
  });

  assert.match(result, /,4=0:,6=/);
  assert.match(result, /,11=1:\n,100=/);
});

test("rejects invalid message metadata and header line injection", () => {
  const valid = {
    sequence: 1,
    timestamp: 2,
    link: "https://download.quark.cn/file",
    filename: "movie.mp4",
    filesize: 10,
    sourceOrigin: "https://pan.quark.cn",
    headers: {}
  };

  for (const override of [
    { sequence: 0 },
    { timestamp: -1 },
    { filename: "" },
    { filename: "bad\nname.mp4" },
    { filesize: -1 },
    { headers: { "X-Test\nInjected": "value" } },
    { headers: { "X-Test": "value\r\nInjected: yes" } }
  ]) {
    assert.throws(
      () => buildIdmMessage({ ...valid, ...override }),
      (error) => error.code === "IDM_REQUEST_INVALID"
    );
  }
});

test("recognizes only an acknowledgement for the matching sequence", () => {
  assert.equal(isIdmAcknowledgement("MSG#7:3;", 7), true);
  assert.equal(isIdmAcknowledgement("MSG#17:3;", 7), false);
  assert.equal(isIdmAcknowledgement("MSG#7:2;", 7), false);
  assert.equal(isIdmAcknowledgement("MSG#7:3; trailing", 7), false);
});
