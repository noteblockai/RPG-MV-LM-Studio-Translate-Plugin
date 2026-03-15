//=============================================================================
// LMTranslator.js  v3.1.0
// 메시지 창 단위 번역 + 밀림현상 방지 + 캐시 + 다음 메시지 프리패치
//=============================================================================
/*:
 * @target MZ
 * @plugindesc v3.0.0 | 메시지 창(칸) 단위 LM Studio 번역 + 밀림방지
 * @author Claude (Anthropic)
 *
 * @help
 * ============================================================
 *  LMTranslator v3 - 메시지 창 단위 번역
 * ============================================================
 *
 * 【동작 원리】
 *  메시지 창이 열릴 때마다 해당 창 텍스트만 번역합니다.
 *  같은 텍스트는 캐시에서 즉시 불러와 재번역하지 않습니다.
 *
 *  첫 번째 표시:
 *    창 열림 → "번역 중..." 표시 → API 호출 → 번역 결과로 교체
 *
 *  두 번째 이후:
 *    창 열림 → 캐시에서 즉시 번역문 표시 (딜레이 없음)
 *
 * 【밀림현상 방지】
 *  RPG Maker MZ 메시지 창은 기본 4줄 표시.
 *  번역 결과가 4줄 초과 시 자동으로 줄바꿈 처리합니다.
 *  - 최대 줄 수 파라미터로 조절 가능
 *  - 초과분은 다음 메시지 창으로 자동 이월 (선택)
 *  - 또는 말줄임표 처리 (선택)
 *
 * 【LM Studio 설정】
 *  LM Studio → Local Server → 모델 로드 → Start Server (포트 1234)
 *
 * 【캐릭터 성향 프롬프트】
 *  메시지 창 화자 이름 기준으로 캐릭터를 감지합니다.
 *  캐릭터 설정에서 이름, 성향, 커스텀 프롬프트를 설정하세요.
 *
 * 【프롬프트 변수】
 *  {sourceLang}  원본 언어
 *  {targetLang}  번역 대상 언어
 *  {charName}    화자 이름
 *  {personality} 캐릭터 성향
 *  {maxLines}    최대 줄 수
 *
 * ============================================================
 *
 * @param grp_api
 * @text ── API 설정 ─────────────────────
 *
 * @param apiUrl
 * @text API URL
 * @desc LM Studio 로컬 서버 주소
 * @default http://localhost:1234/v1/chat/completions
 * @parent grp_api
 *
 * @param modelName
 * @text 모델 이름
 * @desc 사용 모델 (비워두면 현재 LM Studio 로드 모델 자동 사용)
 * @default local-model
 * @parent grp_api
 *
 * @param temperature
 * @text Temperature
 * @type number
 * @decimals 2
 * @min 0
 * @max 2
 * @default 0.2
 * @parent grp_api
 *
 * @param maxTokens
 * @text 최대 토큰
 * @type number
 * @min 64
 * @max 4096
 * @default 512
 * @parent grp_api
 *
 * @param timeoutMs
 * @text 타임아웃 (ms)
 * @type number
 * @min 1000
 * @max 60000
 * @default 15000
 * @parent grp_api
 *
 * @param grp_lang
 * @text ── 언어 설정 ─────────────────────
 *
 * @param sourceLang
 * @text 원본 언어
 * @default Japanese
 * @parent grp_lang
 *
 * @param targetLang
 * @text 번역 대상 언어
 * @default Korean
 * @parent grp_lang
 *
 * @param grp_prompt
 * @text ── 프롬프트 설정 ──────────────────
 *
 * @param systemPrompt
 * @text 기본 시스템 프롬프트
 * @desc LLM에 전달할 번역 지시문. {sourceLang} {targetLang} {maxLines} 변수 사용 가능
 * @type note
 * @default "You are a translation engine. Translate the following text into {targetLang}.\nSTRICT RULES:\n- Output ONLY the {targetLang} translation. Nothing else.\n- Do NOT output the source language characters.\n- Do NOT explain or add any commentary.\n- Preserve RPG Maker control codes exactly: \\n[N], \\c[N], \\v[N], \\i[N], \\!, \\., \\|, \\>, \\<, \\^\n- The result MUST be {maxLines} lines or fewer.\n- If translation is impossible, output the original text as-is."
 * @parent grp_prompt
 *
 * @param charAppendTemplate
 * @text 캐릭터 성향 추가 템플릿
 * @desc 캐릭터 성향 설정 시 시스템 프롬프트 뒤에 자동으로 추가됩니다
 * @type note
 * @default "Speaker: {charName}\nPersonality: {personality}\nReflect this character's unique speech style in the translation."
 * @parent grp_prompt
 *
 * @param characters
 * @text 캐릭터 설정
 * @type struct<Character>[]
 * @default []
 * @parent grp_prompt
 *
 * @param grp_overflow
 * @text ── 밀림 방지 설정 ─────────────────
 *
 * @param maxLinesPerBox
 * @text 창당 최대 줄 수
 * @desc 메시지 창에 표시할 최대 줄 수 (RPG Maker 기본: 4)
 * @type number
 * @min 1
 * @max 10
 * @default 4
 * @parent grp_overflow
 *
 * @param wrapWidth
 * @text 줄 바꿈 기준 너비 (px)
 * @desc 한 줄이 이 너비를 넘으면 자동 줄바꿈. 0이면 자동(창 너비 기준)
 * @type number
 * @min 0
 * @max 2000
 * @default 0
 * @parent grp_overflow
 *
 * @param overflowMode
 * @text 초과 줄 처리 방식
 * @desc 번역 결과가 최대 줄 수 초과 시 처리 방법
 * @type select
 * @option 잘라내기 (초과분 삭제)
 * @value cut
 * @option 말줄임표 추가
 * @value ellipsis
 * @option 그대로 표시 (밀림 감수)
 * @value pass
 * @default ellipsis
 * @parent grp_overflow
 *
 * @param grp_ui
 * @text ── UI 설정 ──────────────────────
 *
 * @param loadingText
 * @text 번역 중 표시 텍스트
 * @desc 번역 API 호출 중 메시지 창에 표시할 텍스트
 * @default \c[8]번역 중...
 * @parent grp_ui
 *
 * @param showLoadingText
 * @text 번역 중 텍스트 표시 여부
 * @type boolean
 * @default true
 * @parent grp_ui
 *
 * @param grp_misc
 * @text ── 동작 설정 ─────────────────────
 *
 * @param enabledByDefault
 * @text 기본 활성화
 * @type boolean
 * @default true
 * @parent grp_misc
 *
 * @param fallbackToOriginal
 * @text 실패 시 원문 표시
 * @type boolean
 * @default true
 * @parent grp_misc
 *
 * @param debugMode
 * @text 디버그 모드
 * @type boolean
 * @default false
 * @parent grp_misc
 *
 * @param cacheFile
 * @text 번역 캐시 파일 경로
 * @desc 번역 결과를 저장할 JSON 파일 경로 (게임 폴더 기준 상대경로)
 * @default data/LMTranslatorCache.json
 * @parent grp_misc
 *
 * @param autoSaveCache
 * @text 번역 시 자동 저장
 * @desc 번역될 때마다 자동으로 JSON 파일에 저장합니다
 * @type boolean
 * @default true
 * @parent grp_misc
 *
 * @command toggleTranslation
 * @text 번역 토글
 * @desc 번역 기능 ON/OFF
 *
 * @command clearCache
 * @text 캐시 초기화
 * @desc 전체 번역 캐시 삭제
 *
 * @command setEnabled
 * @text 번역 활성화 설정
 * @arg enabled
 * @type boolean
 * @default true
 */

/*~struct~Character:
 * @param name
 * @text 캐릭터 이름
 * @desc 메시지 창 화자 이름과 정확히 일치
 *
 * @param personality
 * @text 성향 설명
 * @type note
 * @default ""
 *
 * @param customPrompt
 * @text 커스텀 시스템 프롬프트
 * @desc 비워두면 기본 프롬프트 + 성향 템플릿 사용
 * @type note
 * @default ""
 */

(() => {
    "use strict";
    const PLUGIN_NAME = "LMTranslator";

    //=========================================================================
    // 설정 파싱
    //=========================================================================
    const raw = PluginManager.parameters(PLUGIN_NAME);

    const Cfg = {
        apiUrl:        String(raw.apiUrl        || "http://localhost:1234/v1/chat/completions"),
        modelName:     String(raw.modelName     || "local-model"),
        temperature:   Number(raw.temperature   !== undefined ? raw.temperature   : 0.2),
        maxTokens:     Number(raw.maxTokens     !== undefined ? raw.maxTokens     : 512),
        timeoutMs:     Number(raw.timeoutMs     !== undefined ? raw.timeoutMs     : 15000),
        sourceLang:    String(raw.sourceLang    || "Japanese"),
        targetLang:    String(raw.targetLang    || "Korean"),
        sysPrompt:     (function() { try { return JSON.parse(raw.systemPrompt || "\"\""); } catch(e) { return String(raw.systemPrompt || ""); } })(),
        charAppend:    (function() { try { return JSON.parse(raw.charAppendTemplate || "\"\""); } catch(e) { return String(raw.charAppendTemplate || ""); } })(),
        maxLines:      Math.max(1, Number(raw.maxLinesPerBox !== undefined ? raw.maxLinesPerBox : 4)),
        wrapWidth:     Number(raw.wrapWidth !== undefined ? raw.wrapWidth : 0),
        overflowMode:  String(raw.overflowMode  || "ellipsis"),
        loadingText:   String(raw.loadingText   || "\\c[8]번역 중..."),
        showLoading:   raw.showLoadingText      !== "false",
        enabled:       raw.enabledByDefault     !== "false",
        fallback:      raw.fallbackToOriginal   !== "false",
        debug:         raw.debugMode            === "true",
        cacheFile:     String(raw.cacheFile     || "data/LMTranslatorCache.json"),
        autoSave:      raw.autoSaveCache        !== "false",
        characters:    []
    };

    try {
        Cfg.characters = JSON.parse(raw.characters || "[]")
            .map(s => JSON.parse(s))
            .map(c => ({
                name:    String(c.name || ""),
                persona: (function() { try { return JSON.parse(c.personality || "\"\""); } catch(e) { return String(c.personality || ""); } })(),
                custom:  (function() { try { return JSON.parse(c.customPrompt || "\"\""); } catch(e) { return String(c.customPrompt || ""); } })()
            }));
    } catch (e) {
        console.warn(`[${PLUGIN_NAME}] 캐릭터 파싱 오류:`, e);
    }

    //=========================================================================
    // 런타임 상태
    //=========================================================================
    const State = {
        enabled:      Cfg.enabled,
        cache:        new Map(),
        currentInterp: null,
        activeMapId:  null   // 현재 로드된 맵 ID - 번역 루프 중단 판단용
    };

    //=========================================================================
    // 헬퍼
    //=========================================================================
    const log = (...a) => { if (Cfg.debug) console.log(`[${PLUGIN_NAME}]`, ...a); };

    //=========================================================================
    // JSON 파일 캐시 레이어
    // - 게임 시작 시 파일 → State.cache 로드
    // - 번역 완료 시 State.cache → 파일 저장
    //=========================================================================
    var _fs   = null;
    var _path = null;

    // NW.js 환경에서만 fs/path 사용 가능
    try {
        _fs   = require("fs");
        _path = require("path");
    } catch (e) {
        console.warn("[" + PLUGIN_NAME + "] fs 모듈 없음 - 파일 캐시 비활성화");
    }

    function _getCacheFilePath() {
        if (!_path) return null;
        return _path.join(process.cwd(), Cfg.cacheFile);
    }

    /** JSON 파일에서 캐시 불러오기 (게임 시작 시 1회) */
    function loadCacheFromFile() {
        if (!_fs) return;
        var filePath = _getCacheFilePath();
        try {
            if (_fs.existsSync(filePath)) {
                var raw = _fs.readFileSync(filePath, "utf8");
                var obj = JSON.parse(raw);
                var count = 0;
                Object.keys(obj).forEach(function(k) {
                    State.cache.set(k, obj[k]);
                    count++;
                });
                console.info("[" + PLUGIN_NAME + "] 파일 캐시 로드: " + count + "개 (" + filePath + ")");
            } else {
                console.info("[" + PLUGIN_NAME + "] 캐시 파일 없음 - 새로 생성됩니다: " + filePath);
            }
        } catch (e) {
            console.warn("[" + PLUGIN_NAME + "] 캐시 파일 로드 실패:", e.message);
        }
    }

    /** 현재 State.cache 전체를 JSON 파일에 저장 */
    function saveCacheToFile() {
        if (!_fs || !Cfg.autoSave) return;
        var filePath = _getCacheFilePath();
        try {
            // data 디렉토리가 없으면 생성
            var dir = _path.dirname(filePath);
            if (!_fs.existsSync(dir)) {
                _fs.mkdirSync(dir, { recursive: true });
            }
            var obj = {};
            State.cache.forEach(function(val, key) { obj[key] = val; });
            _fs.writeFileSync(filePath, JSON.stringify(obj, null, 2), "utf8");
            log("캐시 파일 저장 완료: " + State.cache.size + "개");
        } catch (e) {
            console.warn("[" + PLUGIN_NAME + "] 캐시 파일 저장 실패:", e.message);
        }
    }

    // 게임 시작 시 파일 캐시 로드
    loadCacheFromFile();

    function findChar(name) {
        return Cfg.characters.find(c => c.name === name) || null;
    }

    function fill(str, vars) {
        return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ""));
    }

    /** 캐릭터 + 상황에 맞는 시스템 프롬프트 생성 */
    function buildSysPrompt(charName, maxLines) {
        const ch   = findChar(charName);
        const vars = {
            sourceLang:  Cfg.sourceLang,
            targetLang:  Cfg.targetLang,
            charName:    charName || "",
            personality: (ch && ch.persona) ? ch.persona : "",
            maxLines:    String(maxLines)
        };
        // 캐릭터 커스텀 프롬프트 우선
        if (ch && ch.custom && ch.custom.trim()) return fill(ch.custom, vars);
        // 기본 프롬프트 + 성향 추가
        let p = fill(Cfg.sysPrompt, vars);
        if (ch && ch.persona && Cfg.charAppend) {
            p += "\n" + fill(Cfg.charAppend, vars);
        }
        return p;
    }

    //=========================================================================
    // 글자 너비 측정 기반 자동 줄바꿈
    //=========================================================================

    /**
     * RPG Maker 제어코드를 제외한 실제 표시 너비 추정
     * - 한중일(CJK) 문자: fontSize px
     * - 반각(ASCII 등):   fontSize * 0.55 px
     */
    function measureLineWidth(line, fontSize) {
        // 제어코드 제거 후 순수 텍스트만 측정
        var plain = line.replace(/\\[a-zA-Z!.<>^|{}\[\]\d]+/g, "");
        var width = 0;
        for (var i = 0; i < plain.length; i++) {
            var code = plain.charCodeAt(i);
            // CJK Unified / Hangul / Fullwidth 범위
            if ((code >= 0x1100 && code <= 0x11FF) ||   // 한글 자모
                (code >= 0x3000 && code <= 0x9FFF) ||   // CJK / 한중일
                (code >= 0xA000 && code <= 0xD7AF) ||   // 한글 음절 등
                (code >= 0xF900 && code <= 0xFAFF) ||   // CJK 호환
                (code >= 0xFF00 && code <= 0xFFEF)) {   // 전각
                width += fontSize;
            } else {
                width += fontSize * 0.55;
            }
        }
        return width;
    }

    /**
     * 한 줄을 maxPx 너비 기준으로 여러 줄로 분할
     * 공백이 있으면 공백 기준, 없으면 글자 단위로 자름
     */
    function wrapLine(line, maxPx, fontSize) {
        if (measureLineWidth(line, fontSize) <= maxPx) return [line];

        var result  = [];
        var current = "";

        for (var i = 0; i < line.length; i++) {
            var ch      = line[i];
            var test    = current + ch;
            var testPx  = measureLineWidth(test, fontSize);

            if (testPx > maxPx && current.length > 0) {
                result.push(current);
                current = ch;
            } else {
                current = test;
            }
        }
        if (current.length > 0) result.push(current);
        return result;
    }

    /**
     * 텍스트 전체에 wrapLine 적용 후 splitIntoPages
     * wrapWidth = 0 이면 자동으로 메시지 창 내부 너비 계산
     * hasFace = true 이면 얼굴 그래픽 영역만큼 텍스트 너비 감소
     */
    function wrapAndSplit(text, maxLines, hasFace) {
        // 폰트 크기: $gameSystem이 없으면 기본 26
        var fontSize = (typeof $gameSystem !== "undefined" && $gameSystem.mainFontSize)
            ? $gameSystem.mainFontSize()
            : 26;

        // 패딩
        var padding = (typeof $gameSystem !== "undefined" && $gameSystem.windowPadding)
            ? $gameSystem.windowPadding() * 2
            : 24;

        var boxWidth = (typeof Graphics !== "undefined" ? Graphics.boxWidth : 816);

        // 줄바꿈 기준 너비 결정
        var maxPx = Cfg.wrapWidth;
        if (maxPx <= 0) {
            // 자동: 창 너비 - 패딩
            maxPx = boxWidth - padding * 2 - 16;
        }

        // 얼굴 그래픽이 있으면 텍스트 영역에서 얼굴 너비 + 간격 빼기
        // RPG Maker MZ 기본 얼굴 크기: 144px + 오른쪽 여백 12px
        if (hasFace) {
            var faceWidth = (typeof ImageManager !== "undefined" && ImageManager.faceWidth)
                ? ImageManager.faceWidth + 12
                : 156;
            maxPx -= faceWidth;
            log("얼굴 그래픽 감지 → 텍스트 너비: " + maxPx + "px (얼굴 " + faceWidth + "px 제외)");
        } else {
            log("얼굴 없음 → 텍스트 너비: " + maxPx + "px");
        }

        // 각 줄에 wrapLine 적용
        var rawLines = text.split("\n");
        var wrapped  = [];
        rawLines.forEach(function(line) {
            var wLines = wrapLine(line, maxPx, fontSize);
            wLines.forEach(function(l) { wrapped.push(l); });
        });

        if (wrapped.length !== rawLines.length) {
            log("줄바꿈: " + rawLines.length + "줄 → " + wrapped.length + "줄 (maxPx=" + maxPx + ")");
        }

        // splitIntoPages
        if (wrapped.length <= maxLines) return [wrapped];
        var pages = [];
        for (var i = 0; i < wrapped.length; i += maxLines) {
            pages.push(wrapped.slice(i, i + maxLines));
        }
        log("페이지 분할: " + wrapped.length + "줄 → " + pages.length + "페이지");
        return pages;
    }

    //=========================================================================
    // 줄 초과 시 페이지 분할 (wrapAndSplit으로 통합)
    //=========================================================================
    function splitIntoPages(text, maxLines, hasFace) {
        return wrapAndSplit(text, maxLines, hasFace);
    }

    //=========================================================================
    // LM Studio API 호출
    //=========================================================================
    async function callAPI(text, charName) {
        // AbortController 미지원 환경 대비 → Promise.race로 타임아웃 처리
        var timeoutPromise = new Promise(function(_, reject) {
            setTimeout(function() {
                reject(new Error("TIMEOUT"));
            }, Cfg.timeoutMs);
        });

        var fetchPromise = fetch(Cfg.apiUrl, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify({
                model:       Cfg.modelName,
                temperature: Cfg.temperature,
                max_tokens:  Cfg.maxTokens,
                messages: [
                    { role: "system", content: buildSysPrompt(charName, Cfg.maxLines) },
                    { role: "user",   content: text }
                ]
            })
        });

        try {
            var res = await Promise.race([fetchPromise, timeoutPromise]);
            if (!res.ok) throw new Error("HTTP " + res.status);
            var data = await res.json();
            var content = data && data.choices && data.choices[0] &&
                          data.choices[0].message && data.choices[0].message.content;
            return content ? content.trim() : null;

        } catch (e) {
            var why = (e.message === "TIMEOUT") ? ("타임아웃(" + Cfg.timeoutMs + "ms)") : e.message;
            console.warn("[" + PLUGIN_NAME + "] API 실패 (" + why + ")");
            return null;
        }
    }

    //=========================================================================
    // $gameMessage 현재 창 정보 수집
    //=========================================================================
    function getMessageInfo() {
        // speakerName: MZ 1.6+ API, 구버전은 빈 문자열
        const charName = (typeof $gameMessage.speakerName === "function")
            ? ($gameMessage.speakerName() || "")
            : "";
        const text     = $gameMessage.allText();
        return { charName, text };
    }

    /** 캐시 키: "화자이름|원문텍스트" */
    function makeCacheKey(charName, text) {
        return `${charName}||${text}`;
    }

    //=========================================================================
    // 다음 메시지 블록 미리보기 (인터프리터 커맨드 리스트 스캔)
    //=========================================================================

    /**
     * 현재 인터프리터의 _list에서 현재 위치 이후
     * 남아있는 모든 101+401 메시지 블록을 배열로 반환
     */
    function peekAllBlocks(interp) {
        if (!interp || !interp._list) return [];
        const list   = interp._list;
        const blocks = [];
        let i = interp._index + 1;

        // 현재 창에 속한 401 줄들 먼저 건너뛰기
        while (i < list.length && list[i].code === 401) i++;

        // 이후 모든 101 블록 수집
        while (i < list.length) {
            if (list[i].code === 101) {
                const speakerName = list[i].parameters[4] || "";
                const lines = [];
                let j = i + 1;
                while (j < list.length && list[j].code === 401) {
                    lines.push(list[j].parameters[0]);
                    j++;
                }
                if (lines.length > 0) {
                    blocks.push({ speakerName, text: lines.join("\n") });
                }
                i = j;
            } else {
                i++;
            }
        }
        return blocks;
    }

    /**
     * 현재 이후 남은 모든 메시지 블록을 백그라운드에서 병렬 번역
     * - 이미 캐시된 항목은 건너뜀
     * - 로딩 표시 없이 조용히 실행
     */
    function prefetchNext(interp) {
        if (!State.enabled) return;

        const blocks = peekAllBlocks(interp);
        if (blocks.length === 0) return;

        // 캐시 미보유 블록만 추림
        const pending = blocks.filter(
            b => !State.cache.has(makeCacheKey(b.speakerName, b.text))
        );
        if (pending.length === 0) {
            log(`프리패치 전체 스킵 (${blocks.length}개 모두 캐시됨)`);
            return;
        }

        log(`프리패치 시작: ${pending.length}개 순차 번역 (전체 ${blocks.length}개 중 미캐시)`);

        // 1개씩 순차 번역 (이전 번역 완료 후 다음 요청)
        (async () => {
            for (const block of pending) {
                const key = makeCacheKey(block.speakerName, block.text);
                // 루프 도중 다른 경로로 캐시됐을 수 있으니 재확인
                if (State.cache.has(key)) {
                    log(`프리패치 스킵 (루프 중 캐시됨): "${block.text.slice(0, 25)}..."`);
                    continue;
                }
                const result = await callAPI(block.text, block.speakerName);
                // 캐시에는 번역 전문 저장 (표시 시 splitIntoPages로 분할)
                const translated = result ? result.trim() : null;

                // 번역 결과가 원문과 동일하거나 없으면 캐시 저장 안 함
                const isTranslated = translated && translated !== block.text.trim();
                if (isTranslated) {
                    State.cache.set(key, translated);
                    saveCacheToFile();
                    log("프리패치 완료 [" + (block.speakerName || "?") + "]: " + translated.slice(0, 40));
                } else {
                    log("프리패치 번역 실패 또는 원문과 동일 [" + (block.speakerName || "?") + "] - 캐시 미저장");
                }
            }
            log("프리패치 전체 완료");
        })();
    }

    //=========================================================================
    // 맵 전체 메시지 백그라운드 순차 번역
    // - Scene_Map 시작 시 $dataMap 전체 이벤트 스캔
    // - 캐시 없는 메시지만 1개씩 순차 번역 → 캐시 저장
    // - 게임 진행 차단 없이 백그라운드에서 조용히 실행
    //=========================================================================

    /**
     * $dataMap.events 전체에서 모든 메시지 블록 추출
     */
    function scanMapBlocks(mapData) {
        var blocks = [];
        if (!mapData || !mapData.events) return blocks;

        mapData.events.forEach(function(ev) {
            if (!ev) return;
            ev.pages.forEach(function(page) {
                if (!page || !page.list) return;
                var list = page.list;
                var i = 0;
                while (i < list.length) {
                    if (list[i].code === 101) {
                        var speakerName = list[i].parameters[4] || "";
                        var lines = [];
                        var j = i + 1;
                        while (j < list.length && list[j].code === 401) {
                            lines.push(list[j].parameters[0]);
                            j++;
                        }
                        if (lines.length > 0) {
                            blocks.push({ speakerName: speakerName, text: lines.join("\n") });
                        }
                        i = j;
                    } else {
                        i++;
                    }
                }
            });
        });
        return blocks;
    }

    /**
     * 맵의 모든 메시지를 백그라운드에서 1개씩 순차 번역
     */
    async function pretranslateMapBackground(mapData, mapId) {
        if (!State.enabled) return;

        var blocks  = scanMapBlocks(mapData);
        var pending = blocks.filter(function(b) {
            return !State.cache.has(makeCacheKey(b.speakerName, b.text));
        });

        if (pending.length === 0) {
            log("MAP" + mapId + ": 번역할 메시지 없음 (전체 캐시됨)");
            return;
        }

        log("MAP" + mapId + ": 백그라운드 번역 시작 - " + pending.length + "개 (전체 " + blocks.length + "개 중 미캐시)");

        for (var i = 0; i < pending.length; i++) {
            // 현재 맵이 바뀌었으면 즉시 중단
            // (await 이후에도 체크하므로 API 응답 직후 중단 가능)
            if (State.activeMapId !== mapId) {
                log("MAP" + mapId + ": 백그라운드 번역 중단 → 현재 맵은 MAP" + State.activeMapId);
                return;
            }

            var block = pending[i];
            var key   = makeCacheKey(block.speakerName, block.text);

            if (State.cache.has(key)) continue;

            var result = await callAPI(block.text, block.speakerName);

            // API 응답이 돌아온 후 다시 한번 맵 체크
            if (State.activeMapId !== mapId) {
                log("MAP" + mapId + ": 번역 응답 수신 후 맵 전환 감지 → 중단");
                return;
            }

            var translated = result ? result.trim() : null;

            var isTranslated = translated && translated !== block.text.trim();
            if (isTranslated) {
                State.cache.set(key, translated);
                saveCacheToFile();
                log("MAP" + mapId + " [" + (i + 1) + "/" + pending.length + "] " +
                    (block.speakerName || "?") + ": " + translated.slice(0, 40));
            } else {
                log("MAP" + mapId + " [" + (i + 1) + "/" + pending.length + "] 번역 실패 - 스킵");
            }
        }

        log("MAP" + mapId + ": 백그라운드 번역 완료");
    }

    //=========================================================================
    // Scene_Map 패치 - 맵 로드 완료 시 백그라운드 번역 시작
    //=========================================================================
    var _Scene_Map_onMapLoaded = Scene_Map.prototype.onMapLoaded;
    Scene_Map.prototype.onMapLoaded = function() {
        _Scene_Map_onMapLoaded.call(this);

        var mapId   = $gameMap.mapId();
        var mapData = $dataMap;

        // 현재 활성 맵 ID 갱신 → 이전 맵 번역 루프는 API 응답 후 자동 중단
        State.activeMapId = mapId;

        log("MAP" + mapId + " 로드 완료 → 백그라운드 번역 예약");

        setTimeout(function() {
            pretranslateMapBackground(mapData, mapId);
        }, 0);
    };

    //=========================================================================
    // Window_Message 패치
    //
    // 흐름:
    //  [1] startMessage 호출
    //      ├─ 캐시 HIT  → 번역문으로 $gameMessage 교체 후 바로 표시
    //      └─ 캐시 MISS → 원문 보관, 로딩 텍스트 표시 후 API 비동기 호출
    //
    //  [2] API 응답 도착
    //      → $gameMessage 교체 → 현재 창 닫기 → 번역문으로 재시작
    //=========================================================================

    // 내부 상태 플래그
    const MsgState = {
        IDLE:         "IDLE",
        WAIT_API:     "WAIT_API",   // API 응답 대기 중
        SHOW_RESULT:  "SHOW_RESULT" // 번역 결과 표시 준비 완료
    };

    const _initMsg = Window_Message.prototype.initialize;
    Window_Message.prototype.initialize = function(rect) {
        _initMsg.call(this, rect);
        this._lmtState         = MsgState.IDLE;
        this._lmtOriginalText  = "";
        this._lmtCharName      = "";
        this._lmtFaceInfo      = null;
        this._lmtSpeaker       = "";
        this._lmtBackground    = 0;
        this._lmtPosition      = 2;
        this._lmtPendingLines  = [];  // ← 번역 결과 임시 보관 (창 닫히는 동안 유지)
    };

    const _startMessage = Window_Message.prototype.startMessage;
    Window_Message.prototype.startMessage = function() {

        // ── 번역 비활성화 ──────────────────────────────────
        if (!State.enabled) {
            _startMessage.call(this);
            return;
        }

        // ── SHOW_RESULT: 번역 완료 후 재진입 ──────────────
        // $gameMessage가 엔진에 의해 지워졌을 수 있으므로
        // 인스턴스 변수에 저장해둔 번역 결과로 직접 복원
        if (this._lmtState === MsgState.SHOW_RESULT) {
            this._lmtState = MsgState.IDLE;
            $gameMessage.clear();
            this._restoreMessageMeta();
            this._lmtPendingLines.forEach(function(line) { $gameMessage.add(line); });
            this._lmtPendingLines = [];
            _startMessage.call(this);
            return;
        }

        // ── WAIT_API: API 대기 중 중복 호출 무시 ──────────
        if (this._lmtState === MsgState.WAIT_API) return;

        // ── IDLE: 새 메시지 시작 ───────────────────────────
        const { charName, text } = getMessageInfo();

        // 빈 메시지는 그냥 통과
        if (!text.trim()) {
            _startMessage.call(this);
            return;
        }

        const key = makeCacheKey(charName, text);

        // ── 캐시 HIT: 번역문 즉시 적용 ────────────────────
        if (State.cache.has(key)) {
            log(`캐시 HIT: "${charName}" | "${text.slice(0, 25)}..."`);
            this._applyTranslation(State.cache.get(key), charName);
            _startMessage.call(this);
            prefetchNext(State.currentInterp);
            return;
        }

        // ── 캐시 MISS: API 호출 ────────────────────────────
        log(`번역 요청: "${charName}" | "${text.slice(0, 30)}..."`);

        // 현재 메시지 메타 정보 보관
        this._lmtOriginalText = text;
        this._lmtCharName     = charName;
        this._lmtSpeaker      = charName;
        this._lmtBackground   = $gameMessage.background();
        this._lmtPosition     = $gameMessage.positionType();
        this._lmtFaceInfo     = {
            name:  $gameMessage.faceName(),
            index: $gameMessage.faceIndex()
        };

        this._lmtState = MsgState.WAIT_API;

        // 로딩 텍스트 표시
        if (Cfg.showLoading) {
            $gameMessage.clear();
            this._restoreMessageMeta();
            $gameMessage.add(Cfg.loadingText);
            _startMessage.call(this);
        }

        // 비동기 번역
        var self = this;
        callAPI(text, charName).then(function(result) {
            var translated = result ? result.trim() : null;

            // 번역 결과가 없거나 원문과 동일하면 캐시 저장 안 함
            var isTranslated = translated && translated !== text.trim();

            if (isTranslated) {
                log("번역 완료 [" + (charName || "?") + "]: " + translated.slice(0, 40));
                State.cache.set(key, translated);
                saveCacheToFile();
            } else {
                log("번역 실패 또는 원문과 동일 - 캐시 미저장, 원문 표시");
                translated = Cfg.fallback ? text : "";
            }

            // splitIntoPages로 maxLines 단위 분할
            // 얼굴 그래픽 유무에 따라 텍스트 너비 자동 조정
            var hasFace = !!(self._lmtFaceInfo && self._lmtFaceInfo.name);
            var pages = splitIntoPages(translated, Cfg.maxLines, hasFace);

            // 첫 페이지를 현재 창에 표시
            self._lmtPendingLines = pages[0];
            self._lmtState = MsgState.SHOW_RESULT;

            // 2번째 페이지부터 $gameMessage 큐에 추가
            // (첫 창이 닫히면 엔진이 순서대로 다음 창을 자동 표시)
            for (var p = 1; p < pages.length; p++) {
                (function(pageLines) {
                    var origAdd = $gameMessage.add.bind($gameMessage);
                    // 페이지별로 101 커맨드 없이 줄만 추가하면
                    // 엔진이 4줄 단위로 자동 페이지 처리함
                    pageLines.forEach(function(line) {
                        $gameMessage.add(line);
                    });
                })(pages[p]);
            }

            // 다음 메시지 프리패치 시작
            prefetchNext(State.currentInterp);

            // 로딩 창 닫기 → update()에서 isClosed() 감지 후 SHOW_RESULT 재진입
            if (self.isOpen() || self.isOpening()) {
                self.close();
            } else {
                self.startMessage();
            }
        });
    };

    /** $gameMessage 메타 정보(얼굴/위치/배경/화자) 복원 */
    Window_Message.prototype._restoreMessageMeta = function() {
        if (this._lmtFaceInfo) {
            $gameMessage.setFaceImage(this._lmtFaceInfo.name, this._lmtFaceInfo.index);
        }
        $gameMessage.setBackground(this._lmtBackground);
        $gameMessage.setPositionType(this._lmtPosition);
        if (this._lmtSpeaker && typeof $gameMessage.setSpeakerName === "function") {
            $gameMessage.setSpeakerName(this._lmtSpeaker);
        }
    };

    /** 번역문을 $gameMessage에 직접 적용 (캐시 HIT용) */
    Window_Message.prototype._applyTranslation = function(translatedText, charName) {
        const faceN  = $gameMessage.faceName();
        const faceI  = $gameMessage.faceIndex();
        const bg     = $gameMessage.background();
        const pos    = $gameMessage.positionType();

        // splitIntoPages로 분할 - 얼굴 유무에 따라 텍스트 너비 자동 조정
        var hasFace = !!(faceN && faceN.length > 0);
        var pages = splitIntoPages(translatedText, Cfg.maxLines, hasFace);

        $gameMessage.clear();
        $gameMessage.setFaceImage(faceN, faceI);
        $gameMessage.setBackground(bg);
        $gameMessage.setPositionType(pos);
        if (charName && typeof $gameMessage.setSpeakerName === "function") {
            $gameMessage.setSpeakerName(charName);
        }
        // 첫 페이지 등록
        pages[0].forEach(function(line) { $gameMessage.add(line); });

        // 2페이지 이후는 엔진 큐에 추가 (자동으로 다음 창에 표시됨)
        for (var p = 1; p < pages.length; p++) {
            pages[p].forEach(function(line) { $gameMessage.add(line); });
        }
    };

    //=========================================================================
    // update: SHOW_RESULT 상태에서 창 닫힌 후 자동 재시작
    //=========================================================================
    const _update = Window_Message.prototype.update;
    Window_Message.prototype.update = function() {
        _update.call(this);

        if (this._lmtState === MsgState.SHOW_RESULT) {
            // 창이 완전히 닫히면 재시작
            if (this.isClosed()) {
                this.startMessage();
            }
        }
    };

    //=========================================================================
    // Game_Interpreter 패치
    // 번역 대기 중(WAIT_API / SHOW_RESULT) 이벤트 진행 차단
    //=========================================================================
    const _cmd101 = Game_Interpreter.prototype.command101;
    Game_Interpreter.prototype.command101 = function(params) {
        if ($gameMessage.isBusy()) return false;
        // 현재 인터프리터 참조 저장 → 다음 메시지 미리보기에 사용
        State.currentInterp = this;
        return _cmd101.call(this, params);
    };

    // 메시지 창이 번역 대기 중일 때 isTerminated 를 false로 유지
    const _isNumberInputWindowActive = Window_Message.prototype.isAnySubWindowActive;
    Window_Message.prototype.isAnySubWindowActive = function() {
        if (this._lmtState === MsgState.WAIT_API) return true;
        return _isNumberInputWindowActive
            ? _isNumberInputWindowActive.call(this)
            : false;
    };

    //=========================================================================
    // 플러그인 커맨드 (MZ 전용 - MV에서는 무시)
    //=========================================================================
    if (typeof PluginManager.registerCommand === "function") {
        PluginManager.registerCommand(PLUGIN_NAME, "toggleTranslation", function() {
            State.enabled = !State.enabled;
            console.info("[" + PLUGIN_NAME + "] 번역 " + (State.enabled ? "ON" : "OFF"));
        });

        PluginManager.registerCommand(PLUGIN_NAME, "clearCache", function() {
            var count = State.cache.size;
            State.cache.clear();
            // JSON 파일도 초기화
            if (_fs) {
                var filePath = _getCacheFilePath();
                try {
                    _fs.writeFileSync(filePath, "{}", "utf8");
                } catch (e) {
                    console.warn("[" + PLUGIN_NAME + "] 캐시 파일 초기화 실패:", e.message);
                }
            }
            console.info("[" + PLUGIN_NAME + "] 캐시 " + count + "개 삭제 (파일 포함)");
        });

        PluginManager.registerCommand(PLUGIN_NAME, "setEnabled", function(args) {
            State.enabled = args.enabled === "true" || args.enabled === true;
            console.info("[" + PLUGIN_NAME + "] 번역 " + (State.enabled ? "ON" : "OFF"));
        });
    }

    console.info("[" + PLUGIN_NAME + "] v3.1.0 로드 | 창 단위 번역 | " + Cfg.apiUrl);

})();
