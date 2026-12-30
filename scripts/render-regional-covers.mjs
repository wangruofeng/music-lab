// 四张曲风封面采用套色版画风格，构图和颗粒由曲风编号确定。
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage();
  for (let id = 80; id < 84; id++) {
    const images = await tab.evaluate((id) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1500;
      canvas.height = 1000;
      const c = canvas.getContext("2d"),
        pi = Math.PI;
      const [sky, ink, paper, sun, sea] = [
        ["#e5af55", "#193b38", "#f9e2aa", "#d74a27", "#297875"],
        ["#122e48", "#1c1e3b", "#ffe697", "#f36a50", "#31a899"],
        ["#d54c37", "#301c37", "#ffdb9f", "#ffad32", "#59437d"],
        ["#194844", "#122e38", "#f1d9a2", "#e77b35", "#46887a"],
      ][id - 80];
      const path = (color, d) => {
        c.fillStyle = color;
        c.fill(new Path2D(d));
      };
      const line = (color, d, w = 6) => {
        c.lineWidth = w;
        c.strokeStyle = color;
        c.stroke(new Path2D(d));
      };
      const disc = (x, y, r, col) => {
        c.fillStyle = col;
        c.beginPath();
        c.arc(x, y, r, 0, pi * 2);
        c.fill();
      };
      function guitar(x, y, angle, scale, col) {
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        c.scale(scale, scale);
        path(
          col,
          "M-210 0C-210 -175 -86 -217 65 -150C166 -105 220 -211 333 -83L333 83C220 211 166 105 65 150C-86 217 -210 175 -210 0",
        );
        disc(60, 0, 91, paper);
        disc(60, 0, 80, ink);
        path(ink, "M155 -44H868V44H155Z");
        for (let i = 0; i < 13; i++)
          line(col, "M" + (195 + i * 47) + " -44v88", 4);
        for (let i = -2; i <= 2; i++) line(paper, "M-89 " + i * 12 + "h974", 3);
        c.restore();
      }
      c.fillStyle = sky;
      c.fillRect(0, 0, 1500, 1000);
      if (id === 80) {
        disc(948, 335, 270, sun);
        path(sea, "M0 435Q670 540 1500 380V1000H0Z");
        for (let y = 493; y < 1030; y += 47)
          line(paper, "M0 " + y + "q330 60 750 -4t750 5", 4);
        for (let i = 0; i < 6; i++)
          (line(ink, "M501 210q45 -20 66 11q27 -37 63 -19", 9),
            c.translate(96, -25));
        c.resetTransform();
        guitar(480, 719, -0.49, 1.4, ink);
      } else if (id === 81) {
        for (let i = 0; i < 14; i++)
          disc(890, 455, 750 - i * 54, [ink, sea, sky][i % 3]);
        for (let i = 0; i < 6; i++)
          line(paper, "M-60 " + (20 + i * 32) + "Q400 450 1600 295", 4);
        guitar(1110, 748, -2.17, 1.25, sea);
        guitar(440, 623, -0.78, 1.32, sun);
      } else if (id === 82) {
        disc(560, 438, 519, sun);
        disc(1107, 369, 287, ink);
        c.translate(726, 532);
        c.rotate(-0.25);
        for (let i = 0; i < 13; i++) {
          c.save();
          c.translate(i * 53 - 333, 0);
          c.rotate((i - 6) * 0.024);
          path(ink, "M-48 -320H40V310H-48Z");
          path(sea, "M-36 -319L25 -298V307L-36 285Z");
          line(paper, "M-34 -319V285", 9);
          c.restore();
        }
        path(ink, "M-542 -300H-330V330H-542Z");
        for (let i = 0; i < 12; i++) {
          c.fillStyle = paper;
          c.fillRect(-515, -274 + i * 49, 155, 44);
          if (i % 7 !== 2 && i % 7 !== 6) {
            c.fillStyle = ink;
            c.fillRect(-515, -242 + i * 49, 87, 25);
          }
        }
        for (let i = 0; i < 7; i++) disc(400, i * 56 - 140, 13, sun);
      } else {
        disc(1032, 329, 287, sun);
        for (let i = 0; i < 4; i++)
          path(
            [sea, ink, sea, ink][i],
            "M0 " + (350 + i * 134) + "q330 -206 700 -26t800 -40V1000H0Z",
          );
        for (let x = 46; x < 1500; x += 138)
          line(paper, "M" + x + " 73l70 75l56 -65", 5);
        c.lineJoin = "round";
        c.lineCap = "round";
        line(ink, "M348 815L709 206L1117 815H461", 77);
        line(paper, "M348 815L709 206L1117 815H461", 41);
        line(sun, "M1030 480L555 697", 29);
        disc(555, 697, 25, paper);
      }
      c.resetTransform();
      const frame = c.getImageData(0, 0, 1500, 1000);
      let seed = id;
      for (let i = 0; i < frame.data.length; i += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const n = (seed / 4294967296 - 0.5) * 30;
        for (let k = 0; k < 3; k++) frame.data[i + k] += n;
      }
      c.putImageData(frame, 0, 0);
      return [1500, 510].map((w) => {
        const dst = document.createElement("canvas");
        dst.width = w;
        dst.height = (w * 2) / 3;
        dst.getContext("2d").drawImage(canvas, 0, 0, w, dst.height);
        return dst.toDataURL("image/webp", 0.86).split(",")[1];
      });
    }, id);
    images.forEach((data, k) =>
      writeFileSync(
        "public/genres/" + id + (k ? "-sm" : "") + ".webp",
        Buffer.from(data, "base64"),
      ),
    );
  }
} finally {
  await browser.close();
}
