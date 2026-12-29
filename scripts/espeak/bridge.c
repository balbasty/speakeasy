/* The part of eSpeak NG that turns text into sounds, for the browser. build.mjs compiles it with the source of eSpeak NG into one file, which holds its data too.
 * Copyright (C) 2026 the authors of Speakeasy. GPL-3.0-only. eSpeak NG is GPL-3.0-or-later: see src/credits.ts. */
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/stat.h>
#include <espeak-ng/speak_lib.h>
#include "files.h" /* written by build.mjs: the data as `files`, and FILES */

#define KEEP(name) __attribute__((export_name(name)))
enum { PERIOD = 0x80000 | 40, QUESTION = 0x80000 | 0x2000 | 40, EXCLAMATION = 0x80000 | 0x3000 | 45, COMMA = 0x40000 | 0x1000 | 20, COLON = 0x40000 | 30, SEMICOLON = 0x40000 | 0x1000 | 30, SENTENCE = 0x80000 }; /* CLAUSE_… in translate.h */

/* eSpeak NG asks for files by name. There is no disk here, so build.mjs has it call these instead. */
static int find(const char *path) { for (int i = 0; i < FILES; i++) if (!strcasecmp(path, files[i].path)) return i; return -1; }
FILE *data_fopen(const char *path, const char *mode) { int i = find(path); (void)mode; if (i < 0) { errno = ENOENT; return NULL; } return fmemopen((void *)files[i].bytes, files[i].size, "rb"); }
int data_stat(const char *path, struct stat *s) {
	int i = find(path);
	memset(s, 0, sizeof *s);
	if (!strcasecmp(path, DATA)) { s->st_mode = S_IFDIR; return 0; }
	if (i < 0) { errno = ENOENT; return -1; }
	s->st_mode = S_IFREG; s->st_size = files[i].size;
	return 0;
}
void *data_opendir(const char *path) { (void)path; return NULL; }
char *data_tmpnam(char *name) { (void)name; return NULL; }

static char *out; static size_t held, used;
static void add(const char *s) { size_t n = strlen(s); if (used + n + 1 > held) { held = (used + n + 1) * 2; out = realloc(out, held); } memcpy(out + used, s, n + 1); used += n; }

KEEP("room") void *room(int size) { return malloc(size); }
/* 0 if it is ready */
KEEP("start") int start(void) { return espeak_Initialize(AUDIO_OUTPUT_SYNCHRONOUS, 0, DATA, espeakINITIALIZE_DONT_EXIT) < 0 ? 1 : espeak_SetVoiceByName(VOICE) == EE_OK ? 0 : 2; }
/* The sounds of a text, in UTF-8. As Piper does it: a sign after each clause, and a new line after each sentence. Frees the text. */
KEEP("sounds") const char *sounds(char *text) {
	const void *at = text;
	used = 0; add("");
	while (at) {
		int end = 0; const char *p = espeak_TextToPhonemesWithTerminator(&at, espeakCHARS_UTF8, espeakPHONEMES_IPA, &end);
		end &= 0xFFFFF;
		if (p) add(p);
		add(end == PERIOD ? "." : end == QUESTION ? "?" : end == EXCLAMATION ? "!" : end == COMMA ? "," : end == COLON ? ":" : end == SEMICOLON ? ";" : "");
		add((end & SENTENCE) == SENTENCE ? "\n" : " ");
	}
	free(text);
	return out;
}
