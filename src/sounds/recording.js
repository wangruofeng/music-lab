export const catalogURL = "https://zenodo.org/records/4060432";
export const catalogLicense = "https://creativecommons.org/licenses/by/4.0/";
export const citation =
  "Eduardo Fonseca, Xavier Favory, Jordi Pons, Frederic Font, Xavier Serra. FSD50K: An Open Dataset of Human-Labeled Sound Events. IEEE/ACM TASLP 30 (2022), 829–852.";
export const paper = "https://doi.org/10.1109/TASLP.2021.3133208";
export const datasetLines = [
  citation,
  paper,
  "FSD50K 数据集选段 · CC BY 4.0 · " + catalogLicense,
  catalogURL,
];
export const licenses = {
  cc0: "https://creativecommons.org/publicdomain/zero/1.0/",
  by: "https://creativecommons.org/licenses/by/3.0/",
};
export const locationOf = (c) => "https://freesound.org/s/" + c.file + "/";
export const artist = (c) =>
  c.author === c.user ? c.author : c.author + " (" + c.user + ")";
export function recordingChanges(c) {
  return `从 FSD50K 录音第 ${c.at} 秒起取 ${c.length} 秒，27 Hz 高通，增益 ${c.gain} dB，限幅、首尾淡化，转为 128 kbps 单声道 MP3。`;
}
