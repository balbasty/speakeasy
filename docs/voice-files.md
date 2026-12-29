Files the site's build needs: recordings of the examiner's lines, made with the voices of other people. This is not a version of the app.

Each `.bin` file holds all sounds of one person for one exam, as MP3 files one after the other, and is named after its SHA-256. `pins.json` says which is which: for each person and exam the file, and for each line its bytes and the start of its SHA-256, in the order of the names of the lines. `heard.md` says who is missing in this release, if anybody is, and lists the lines that have no sound and those that a speech model did not hear as written.

The recordings are by Speakeasy, https://github.com/balbasty/speakeasy, under the Creative Commons Attribution 4.0 International licence (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/. They are computer voices, and the names of the people are invented. If you use them, also credit the voice:

- **Alba**: made with Piper's voice en_GB-alba-medium, from the Alba recordings of the Centre for Speech Technology Research (CSTR), University of Edinburgh, https://datashare.ed.ac.uk/handle/10283/3270, CC BY 4.0. We made new recordings with it, slower and with a different loudness.
- **Callum (p252), Jack (p270), Megan (p253) and Erin (p293)**: made with Piper's voice en_GB-vctk-medium, from the VCTK recordings of the Centre for Speech Technology Research (CSTR), University of Edinburgh, https://datashare.ed.ac.uk/handle/10283/3443, CC BY 4.0. We made new recordings with it, slower and with a different loudness.
- **Emma and George**, and other speakers in some exams: made with Kokoro-82M by hexgrad, https://huggingface.co/hexgrad/Kokoro-82M, Apache License 2.0.
