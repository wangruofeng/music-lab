import { transcribe } from "./notes.js";
self.onmessage = ({ data }) => {
  const notes = transcribe(data.samples, data.rate);
  self.postMessage(notes);
};
