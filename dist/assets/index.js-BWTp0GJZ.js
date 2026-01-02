var Ae;(function(e){e.STRING="string",e.NUMBER="number",e.INTEGER="integer",e.BOOLEAN="boolean",e.ARRAY="array",e.OBJECT="object"})(Ae||(Ae={}));var ve;(function(e){e.LANGUAGE_UNSPECIFIED="language_unspecified",e.PYTHON="python"})(ve||(ve={}));var xe;(function(e){e.OUTCOME_UNSPECIFIED="outcome_unspecified",e.OUTCOME_OK="outcome_ok",e.OUTCOME_FAILED="outcome_failed",e.OUTCOME_DEADLINE_EXCEEDED="outcome_deadline_exceeded"})(xe||(xe={}));const Se=["user","model","function","system"];var Re;(function(e){e.HARM_CATEGORY_UNSPECIFIED="HARM_CATEGORY_UNSPECIFIED",e.HARM_CATEGORY_HATE_SPEECH="HARM_CATEGORY_HATE_SPEECH",e.HARM_CATEGORY_SEXUALLY_EXPLICIT="HARM_CATEGORY_SEXUALLY_EXPLICIT",e.HARM_CATEGORY_HARASSMENT="HARM_CATEGORY_HARASSMENT",e.HARM_CATEGORY_DANGEROUS_CONTENT="HARM_CATEGORY_DANGEROUS_CONTENT",e.HARM_CATEGORY_CIVIC_INTEGRITY="HARM_CATEGORY_CIVIC_INTEGRITY"})(Re||(Re={}));var Ie;(function(e){e.HARM_BLOCK_THRESHOLD_UNSPECIFIED="HARM_BLOCK_THRESHOLD_UNSPECIFIED",e.BLOCK_LOW_AND_ABOVE="BLOCK_LOW_AND_ABOVE",e.BLOCK_MEDIUM_AND_ABOVE="BLOCK_MEDIUM_AND_ABOVE",e.BLOCK_ONLY_HIGH="BLOCK_ONLY_HIGH",e.BLOCK_NONE="BLOCK_NONE"})(Ie||(Ie={}));var Oe;(function(e){e.HARM_PROBABILITY_UNSPECIFIED="HARM_PROBABILITY_UNSPECIFIED",e.NEGLIGIBLE="NEGLIGIBLE",e.LOW="LOW",e.MEDIUM="MEDIUM",e.HIGH="HIGH"})(Oe||(Oe={}));var _e;(function(e){e.BLOCKED_REASON_UNSPECIFIED="BLOCKED_REASON_UNSPECIFIED",e.SAFETY="SAFETY",e.OTHER="OTHER"})(_e||(_e={}));var L;(function(e){e.FINISH_REASON_UNSPECIFIED="FINISH_REASON_UNSPECIFIED",e.STOP="STOP",e.MAX_TOKENS="MAX_TOKENS",e.SAFETY="SAFETY",e.RECITATION="RECITATION",e.LANGUAGE="LANGUAGE",e.BLOCKLIST="BLOCKLIST",e.PROHIBITED_CONTENT="PROHIBITED_CONTENT",e.SPII="SPII",e.MALFORMED_FUNCTION_CALL="MALFORMED_FUNCTION_CALL",e.OTHER="OTHER"})(L||(L={}));var Ce;(function(e){e.TASK_TYPE_UNSPECIFIED="TASK_TYPE_UNSPECIFIED",e.RETRIEVAL_QUERY="RETRIEVAL_QUERY",e.RETRIEVAL_DOCUMENT="RETRIEVAL_DOCUMENT",e.SEMANTIC_SIMILARITY="SEMANTIC_SIMILARITY",e.CLASSIFICATION="CLASSIFICATION",e.CLUSTERING="CLUSTERING"})(Ce||(Ce={}));var Te;(function(e){e.MODE_UNSPECIFIED="MODE_UNSPECIFIED",e.AUTO="AUTO",e.ANY="ANY",e.NONE="NONE"})(Te||(Te={}));var $e;(function(e){e.MODE_UNSPECIFIED="MODE_UNSPECIFIED",e.MODE_DYNAMIC="MODE_DYNAMIC"})($e||($e={}));class g extends Error{constructor(t){super(`[GoogleGenerativeAI Error]: ${t}`)}}class $ extends g{constructor(t,r){super(t),this.response=r}}class Ye extends g{constructor(t,r,n,s){super(t),this.status=r,this.statusText=n,this.errorDetails=s}}class R extends g{}class Ve extends g{}const kt="https://generativelanguage.googleapis.com",Pt="v1beta",Mt="0.24.1",Lt="genai-js";var O;(function(e){e.GENERATE_CONTENT="generateContent",e.STREAM_GENERATE_CONTENT="streamGenerateContent",e.COUNT_TOKENS="countTokens",e.EMBED_CONTENT="embedContent",e.BATCH_EMBED_CONTENTS="batchEmbedContents"})(O||(O={}));class Dt{constructor(t,r,n,s,o){this.model=t,this.task=r,this.apiKey=n,this.stream=s,this.requestOptions=o}toString(){var t,r;const n=((t=this.requestOptions)===null||t===void 0?void 0:t.apiVersion)||Pt;let o=`${((r=this.requestOptions)===null||r===void 0?void 0:r.baseUrl)||kt}/${n}/${this.model}:${this.task}`;return this.stream&&(o+="?alt=sse"),o}}function jt(e){const t=[];return e?.apiClient&&t.push(e.apiClient),t.push(`${Lt}/${Mt}`),t.join(" ")}async function Ut(e){var t;const r=new Headers;r.append("Content-Type","application/json"),r.append("x-goog-api-client",jt(e.requestOptions)),r.append("x-goog-api-key",e.apiKey);let n=(t=e.requestOptions)===null||t===void 0?void 0:t.customHeaders;if(n){if(!(n instanceof Headers))try{n=new Headers(n)}catch(s){throw new R(`unable to convert customHeaders value ${JSON.stringify(n)} to Headers: ${s.message}`)}for(const[s,o]of n.entries()){if(s==="x-goog-api-key")throw new R(`Cannot set reserved header name ${s}`);if(s==="x-goog-api-client")throw new R(`Header name ${s} can only be set using the apiClient field`);r.append(s,o)}}return r}async function Ft(e,t,r,n,s,o){const i=new Dt(e,t,r,n,o);return{url:i.toString(),fetchOptions:Object.assign(Object.assign({},zt(o)),{method:"POST",headers:await Ut(i),body:s})}}async function F(e,t,r,n,s,o={},i=fetch){const{url:a,fetchOptions:c}=await Ft(e,t,r,n,s,o);return Gt(a,c,i)}async function Gt(e,t,r=fetch){let n;try{n=await r(e,t)}catch(s){qt(s,e)}return n.ok||await Bt(n,e),n}function qt(e,t){let r=e;throw r.name==="AbortError"?(r=new Ve(`Request aborted when fetching ${t.toString()}: ${e.message}`),r.stack=e.stack):e instanceof Ye||e instanceof R||(r=new g(`Error fetching from ${t.toString()}: ${e.message}`),r.stack=e.stack),r}async function Bt(e,t){let r="",n;try{const s=await e.json();r=s.error.message,s.error.details&&(r+=` ${JSON.stringify(s.error.details)}`,n=s.error.details)}catch{}throw new Ye(`Error fetching from ${t.toString()}: [${e.status} ${e.statusText}] ${r}`,e.status,e.statusText,n)}function zt(e){const t={};if(e?.signal!==void 0||e?.timeout>=0){const r=new AbortController;e?.timeout>=0&&setTimeout(()=>r.abort(),e.timeout),e?.signal&&e.signal.addEventListener("abort",()=>{r.abort()}),t.signal=r.signal}return t}function ye(e){return e.text=()=>{if(e.candidates&&e.candidates.length>0){if(e.candidates.length>1&&console.warn(`This response had ${e.candidates.length} candidates. Returning text from the first candidate only. Access response.candidates directly to use the other candidates.`),V(e.candidates[0]))throw new $(`${x(e)}`,e);return Ht(e)}else if(e.promptFeedback)throw new $(`Text not available. ${x(e)}`,e);return""},e.functionCall=()=>{if(e.candidates&&e.candidates.length>0){if(e.candidates.length>1&&console.warn(`This response had ${e.candidates.length} candidates. Returning function calls from the first candidate only. Access response.candidates directly to use the other candidates.`),V(e.candidates[0]))throw new $(`${x(e)}`,e);return console.warn("response.functionCall() is deprecated. Use response.functionCalls() instead."),Ne(e)[0]}else if(e.promptFeedback)throw new $(`Function call not available. ${x(e)}`,e)},e.functionCalls=()=>{if(e.candidates&&e.candidates.length>0){if(e.candidates.length>1&&console.warn(`This response had ${e.candidates.length} candidates. Returning function calls from the first candidate only. Access response.candidates directly to use the other candidates.`),V(e.candidates[0]))throw new $(`${x(e)}`,e);return Ne(e)}else if(e.promptFeedback)throw new $(`Function call not available. ${x(e)}`,e)},e}function Ht(e){var t,r,n,s;const o=[];if(!((r=(t=e.candidates)===null||t===void 0?void 0:t[0].content)===null||r===void 0)&&r.parts)for(const i of(s=(n=e.candidates)===null||n===void 0?void 0:n[0].content)===null||s===void 0?void 0:s.parts)i.text&&o.push(i.text),i.executableCode&&o.push("\n```"+i.executableCode.language+`
`+i.executableCode.code+"\n```\n"),i.codeExecutionResult&&o.push("\n```\n"+i.codeExecutionResult.output+"\n```\n");return o.length>0?o.join(""):""}function Ne(e){var t,r,n,s;const o=[];if(!((r=(t=e.candidates)===null||t===void 0?void 0:t[0].content)===null||r===void 0)&&r.parts)for(const i of(s=(n=e.candidates)===null||n===void 0?void 0:n[0].content)===null||s===void 0?void 0:s.parts)i.functionCall&&o.push(i.functionCall);if(o.length>0)return o}const Kt=[L.RECITATION,L.SAFETY,L.LANGUAGE];function V(e){return!!e.finishReason&&Kt.includes(e.finishReason)}function x(e){var t,r,n;let s="";if((!e.candidates||e.candidates.length===0)&&e.promptFeedback)s+="Response was blocked",!((t=e.promptFeedback)===null||t===void 0)&&t.blockReason&&(s+=` due to ${e.promptFeedback.blockReason}`),!((r=e.promptFeedback)===null||r===void 0)&&r.blockReasonMessage&&(s+=`: ${e.promptFeedback.blockReasonMessage}`);else if(!((n=e.candidates)===null||n===void 0)&&n[0]){const o=e.candidates[0];V(o)&&(s+=`Candidate was blocked due to ${o.finishReason}`,o.finishMessage&&(s+=`: ${o.finishMessage}`))}return s}function j(e){return this instanceof j?(this.v=e,this):new j(e)}function Jt(e,t,r){if(!Symbol.asyncIterator)throw new TypeError("Symbol.asyncIterator is not defined.");var n=r.apply(e,t||[]),s,o=[];return s={},i("next"),i("throw"),i("return"),s[Symbol.asyncIterator]=function(){return this},s;function i(f){n[f]&&(s[f]=function(p){return new Promise(function(h,v){o.push([f,p,h,v])>1||a(f,p)})})}function a(f,p){try{c(n[f](p))}catch(h){d(o[0][3],h)}}function c(f){f.value instanceof j?Promise.resolve(f.value.v).then(u,l):d(o[0][2],f)}function u(f){a("next",f)}function l(f){a("throw",f)}function d(f,p){f(p),o.shift(),o.length&&a(o[0][0],o[0][1])}}const ke=/^data\: (.*)(?:\n\n|\r\r|\r\n\r\n)/;function Yt(e){const t=e.body.pipeThrough(new TextDecoderStream("utf8",{fatal:!0})),r=Xt(t),[n,s]=r.tee();return{stream:Wt(n),response:Vt(s)}}async function Vt(e){const t=[],r=e.getReader();for(;;){const{done:n,value:s}=await r.read();if(n)return ye(Qt(t));t.push(s)}}function Wt(e){return Jt(this,arguments,function*(){const r=e.getReader();for(;;){const{value:n,done:s}=yield j(r.read());if(s)break;yield yield j(ye(n))}})}function Xt(e){const t=e.getReader();return new ReadableStream({start(n){let s="";return o();function o(){return t.read().then(({value:i,done:a})=>{if(a){if(s.trim()){n.error(new g("Failed to parse stream"));return}n.close();return}s+=i;let c=s.match(ke),u;for(;c;){try{u=JSON.parse(c[1])}catch{n.error(new g(`Error parsing JSON response: "${c[1]}"`));return}n.enqueue(u),s=s.substring(c[0].length),c=s.match(ke)}return o()}).catch(i=>{let a=i;throw a.stack=i.stack,a.name==="AbortError"?a=new Ve("Request aborted when reading from the stream"):a=new g("Error reading from the stream"),a})}}})}function Qt(e){const t=e[e.length-1],r={promptFeedback:t?.promptFeedback};for(const n of e){if(n.candidates){let s=0;for(const o of n.candidates)if(r.candidates||(r.candidates=[]),r.candidates[s]||(r.candidates[s]={index:s}),r.candidates[s].citationMetadata=o.citationMetadata,r.candidates[s].groundingMetadata=o.groundingMetadata,r.candidates[s].finishReason=o.finishReason,r.candidates[s].finishMessage=o.finishMessage,r.candidates[s].safetyRatings=o.safetyRatings,o.content&&o.content.parts){r.candidates[s].content||(r.candidates[s].content={role:o.content.role||"user",parts:[]});const i={};for(const a of o.content.parts)a.text&&(i.text=a.text),a.functionCall&&(i.functionCall=a.functionCall),a.executableCode&&(i.executableCode=a.executableCode),a.codeExecutionResult&&(i.codeExecutionResult=a.codeExecutionResult),Object.keys(i).length===0&&(i.text=""),r.candidates[s].content.parts.push(i)}s++}n.usageMetadata&&(r.usageMetadata=n.usageMetadata)}return r}async function We(e,t,r,n){const s=await F(t,O.STREAM_GENERATE_CONTENT,e,!0,JSON.stringify(r),n);return Yt(s)}async function Xe(e,t,r,n){const o=await(await F(t,O.GENERATE_CONTENT,e,!1,JSON.stringify(r),n)).json();return{response:ye(o)}}function Qe(e){if(e!=null){if(typeof e=="string")return{role:"system",parts:[{text:e}]};if(e.text)return{role:"system",parts:[e]};if(e.parts)return e.role?e:{role:"system",parts:e.parts}}}function U(e){let t=[];if(typeof e=="string")t=[{text:e}];else for(const r of e)typeof r=="string"?t.push({text:r}):t.push(r);return Zt(t)}function Zt(e){const t={role:"user",parts:[]},r={role:"function",parts:[]};let n=!1,s=!1;for(const o of e)"functionResponse"in o?(r.parts.push(o),s=!0):(t.parts.push(o),n=!0);if(n&&s)throw new g("Within a single message, FunctionResponse cannot be mixed with other type of part in the request for sending chat message.");if(!n&&!s)throw new g("No content is provided for sending chat message.");return n?t:r}function er(e,t){var r;let n={model:t?.model,generationConfig:t?.generationConfig,safetySettings:t?.safetySettings,tools:t?.tools,toolConfig:t?.toolConfig,systemInstruction:t?.systemInstruction,cachedContent:(r=t?.cachedContent)===null||r===void 0?void 0:r.name,contents:[]};const s=e.generateContentRequest!=null;if(e.contents){if(s)throw new R("CountTokensRequest must have one of contents or generateContentRequest, not both.");n.contents=e.contents}else if(s)n=Object.assign(Object.assign({},n),e.generateContentRequest);else{const o=U(e);n.contents=[o]}return{generateContentRequest:n}}function Pe(e){let t;return e.contents?t=e:t={contents:[U(e)]},e.systemInstruction&&(t.systemInstruction=Qe(e.systemInstruction)),t}function tr(e){return typeof e=="string"||Array.isArray(e)?{content:U(e)}:e}const Me=["text","inlineData","functionCall","functionResponse","executableCode","codeExecutionResult"],rr={user:["text","inlineData"],function:["functionResponse"],model:["text","functionCall","executableCode","codeExecutionResult"],system:["text"]};function nr(e){let t=!1;for(const r of e){const{role:n,parts:s}=r;if(!t&&n!=="user")throw new g(`First content should be with role 'user', got ${n}`);if(!Se.includes(n))throw new g(`Each item should include role field. Got ${n} but valid roles are: ${JSON.stringify(Se)}`);if(!Array.isArray(s))throw new g("Content should have 'parts' property with an array of Parts");if(s.length===0)throw new g("Each Content should have at least one part");const o={text:0,inlineData:0,functionCall:0,functionResponse:0,fileData:0,executableCode:0,codeExecutionResult:0};for(const a of s)for(const c of Me)c in a&&(o[c]+=1);const i=rr[n];for(const a of Me)if(!i.includes(a)&&o[a]>0)throw new g(`Content with role '${n}' can't contain '${a}' part`);t=!0}}function Le(e){var t;if(e.candidates===void 0||e.candidates.length===0)return!1;const r=(t=e.candidates[0])===null||t===void 0?void 0:t.content;if(r===void 0||r.parts===void 0||r.parts.length===0)return!1;for(const n of r.parts)if(n===void 0||Object.keys(n).length===0||n.text!==void 0&&n.text==="")return!1;return!0}const De="SILENT_ERROR";class sr{constructor(t,r,n,s={}){this.model=r,this.params=n,this._requestOptions=s,this._history=[],this._sendPromise=Promise.resolve(),this._apiKey=t,n?.history&&(nr(n.history),this._history=n.history)}async getHistory(){return await this._sendPromise,this._history}async sendMessage(t,r={}){var n,s,o,i,a,c;await this._sendPromise;const u=U(t),l={safetySettings:(n=this.params)===null||n===void 0?void 0:n.safetySettings,generationConfig:(s=this.params)===null||s===void 0?void 0:s.generationConfig,tools:(o=this.params)===null||o===void 0?void 0:o.tools,toolConfig:(i=this.params)===null||i===void 0?void 0:i.toolConfig,systemInstruction:(a=this.params)===null||a===void 0?void 0:a.systemInstruction,cachedContent:(c=this.params)===null||c===void 0?void 0:c.cachedContent,contents:[...this._history,u]},d=Object.assign(Object.assign({},this._requestOptions),r);let f;return this._sendPromise=this._sendPromise.then(()=>Xe(this._apiKey,this.model,l,d)).then(p=>{var h;if(Le(p.response)){this._history.push(u);const v=Object.assign({parts:[],role:"model"},(h=p.response.candidates)===null||h===void 0?void 0:h[0].content);this._history.push(v)}else{const v=x(p.response);v&&console.warn(`sendMessage() was unsuccessful. ${v}. Inspect response object for details.`)}f=p}).catch(p=>{throw this._sendPromise=Promise.resolve(),p}),await this._sendPromise,f}async sendMessageStream(t,r={}){var n,s,o,i,a,c;await this._sendPromise;const u=U(t),l={safetySettings:(n=this.params)===null||n===void 0?void 0:n.safetySettings,generationConfig:(s=this.params)===null||s===void 0?void 0:s.generationConfig,tools:(o=this.params)===null||o===void 0?void 0:o.tools,toolConfig:(i=this.params)===null||i===void 0?void 0:i.toolConfig,systemInstruction:(a=this.params)===null||a===void 0?void 0:a.systemInstruction,cachedContent:(c=this.params)===null||c===void 0?void 0:c.cachedContent,contents:[...this._history,u]},d=Object.assign(Object.assign({},this._requestOptions),r),f=We(this._apiKey,this.model,l,d);return this._sendPromise=this._sendPromise.then(()=>f).catch(p=>{throw new Error(De)}).then(p=>p.response).then(p=>{if(Le(p)){this._history.push(u);const h=Object.assign({},p.candidates[0].content);h.role||(h.role="model"),this._history.push(h)}else{const h=x(p);h&&console.warn(`sendMessageStream() was unsuccessful. ${h}. Inspect response object for details.`)}}).catch(p=>{p.message!==De&&console.error(p)}),f}}async function or(e,t,r,n){return(await F(t,O.COUNT_TOKENS,e,!1,JSON.stringify(r),n)).json()}async function ir(e,t,r,n){return(await F(t,O.EMBED_CONTENT,e,!1,JSON.stringify(r),n)).json()}async function ar(e,t,r,n){const s=r.requests.map(i=>Object.assign(Object.assign({},i),{model:t}));return(await F(t,O.BATCH_EMBED_CONTENTS,e,!1,JSON.stringify({requests:s}),n)).json()}class je{constructor(t,r,n={}){this.apiKey=t,this._requestOptions=n,r.model.includes("/")?this.model=r.model:this.model=`models/${r.model}`,this.generationConfig=r.generationConfig||{},this.safetySettings=r.safetySettings||[],this.tools=r.tools,this.toolConfig=r.toolConfig,this.systemInstruction=Qe(r.systemInstruction),this.cachedContent=r.cachedContent}async generateContent(t,r={}){var n;const s=Pe(t),o=Object.assign(Object.assign({},this._requestOptions),r);return Xe(this.apiKey,this.model,Object.assign({generationConfig:this.generationConfig,safetySettings:this.safetySettings,tools:this.tools,toolConfig:this.toolConfig,systemInstruction:this.systemInstruction,cachedContent:(n=this.cachedContent)===null||n===void 0?void 0:n.name},s),o)}async generateContentStream(t,r={}){var n;const s=Pe(t),o=Object.assign(Object.assign({},this._requestOptions),r);return We(this.apiKey,this.model,Object.assign({generationConfig:this.generationConfig,safetySettings:this.safetySettings,tools:this.tools,toolConfig:this.toolConfig,systemInstruction:this.systemInstruction,cachedContent:(n=this.cachedContent)===null||n===void 0?void 0:n.name},s),o)}startChat(t){var r;return new sr(this.apiKey,this.model,Object.assign({generationConfig:this.generationConfig,safetySettings:this.safetySettings,tools:this.tools,toolConfig:this.toolConfig,systemInstruction:this.systemInstruction,cachedContent:(r=this.cachedContent)===null||r===void 0?void 0:r.name},t),this._requestOptions)}async countTokens(t,r={}){const n=er(t,{model:this.model,generationConfig:this.generationConfig,safetySettings:this.safetySettings,tools:this.tools,toolConfig:this.toolConfig,systemInstruction:this.systemInstruction,cachedContent:this.cachedContent}),s=Object.assign(Object.assign({},this._requestOptions),r);return or(this.apiKey,this.model,n,s)}async embedContent(t,r={}){const n=tr(t),s=Object.assign(Object.assign({},this._requestOptions),r);return ir(this.apiKey,this.model,n,s)}async batchEmbedContents(t,r={}){const n=Object.assign(Object.assign({},this._requestOptions),r);return ar(this.apiKey,this.model,t,n)}}class cr{constructor(t){this.apiKey=t}getGenerativeModel(t,r){if(!t.model)throw new g("Must provide a model name. Example: genai.getGenerativeModel({ model: 'my-model-name' })");return new je(this.apiKey,t,r)}getGenerativeModelFromCachedContent(t,r,n){if(!t.name)throw new R("Cached content must contain a `name` field.");if(!t.model)throw new R("Cached content must contain a `model` field.");const s=["model","systemInstruction"];for(const i of s)if(r?.[i]&&t[i]&&r?.[i]!==t[i]){if(i==="model"){const a=r.model.startsWith("models/")?r.model.replace("models/",""):r.model,c=t.model.startsWith("models/")?t.model.replace("models/",""):t.model;if(a===c)continue}throw new R(`Different value for "${i}" specified in modelParams (${r[i]}) and cachedContent (${t[i]})`)}const o=Object.assign(Object.assign({},r),{model:t.model,tools:t.tools,toolConfig:t.toolConfig,systemInstruction:t.systemInstruction,cachedContent:t});return new je(this.apiKey,o,n)}}let E=null;const G=e=>{E=new cr(e),chrome.storage.local.set({geminiApiKey:e})},lr=e=>new Promise(t=>setTimeout(t,e)),q=e=>{const t=e.indexOf("{");if(t===-1)return e;let r=0,n=-1;for(let s=t;s<e.length;s++)if(e[s]==="{")r++;else if(e[s]==="}"&&(r--,r===0)){n=s;break}return n!==-1?e.substring(t,n+1):e},Q=async(e,t=null)=>{let n=0;for(;n<3;)try{return(await E.getGenerativeModel({model:"gemini-1.5-flash"}).generateContent(e)).response}catch(s){if(s.status===429||s.message?.includes("429")){console.warn(`Gemini rate limited (Attempt ${n+1}/3). Retrying...`),await lr(1e3*Math.pow(2,n)),n++;continue}if(s.status===404||s.message?.includes("404")||n===2){console.warn("Gemini primary model unavailable, trying experimental fallback...");try{return(await E.getGenerativeModel({model:"gemini-2.0-flash-exp"}).generateContent(e)).response}catch(o){throw console.error("Gemini fallback model also failed:",o),o}}throw s}};chrome.storage.local.get(["geminiApiKey"],e=>{e.geminiApiKey&&G(e.geminiApiKey)});const ur=async(e,t)=>{if(!E){const n=await chrome.storage.local.get(["geminiApiKey"]);if(n.geminiApiKey)G(n.geminiApiKey);else return{error:"AI not initialized. Please provide API Key in the extension settings."}}const r=`You are an expert accessibility developer.
The following HTML snippet has an accessibility error:

HTML: \`${t}\`
Error: ${e.help} (${e.id})
Impact: ${e.impact}

Explain the issue in simple terms and provide a corrected version of the code snippet.
ALSO provide a structured "remediation" object to programmatically fix the issue if possible.

Supported remediation types:
- "setAttribute": { "type": "setAttribute", "target": "selector", "attribute": "name", "value": "value" }
- "removeAttribute": { "type": "removeAttribute", "target": "selector", "attribute": "name" }
- "setText": { "type": "setText", "target": "selector", "value": "text content" }
- "replaceElement": { "type": "replaceElement", "target": "selector", "html": "new outer HTML" }

Format the response as JSON:
{
  "explanation": "Simple explanation...",
  "fix": "Corrected HTML snippet...",
  "remediation": { "type": "setAttribute", ... } // MUST include valid 'type'
}

IMPORTANT: 'remediation.type' is REQUIRED if remediation is provided.`;try{const n=await Q(r);if(!n)throw new Error("No response from AI");const s=n.text();try{const o=q(s),i=JSON.parse(o);return i.remediation&&!["setAttribute","removeAttribute","setText","replaceElement"].includes(i.remediation.type)&&(console.warn("Invalid remediation type from AI:",i.remediation.type),i.remediation=null),i}catch(o){return console.warn("JSON Parse Error:",o),{explanation:s,fix:"",remediation:null}}}catch(n){return console.error("AI Error:",n),n.message?.includes("429")?{error:"Gemini API quota exceeded. Please check your billing or try again later."}:{error:"Failed to generate fix. Please check your API Key."}}},dr=async e=>{if(!E){const n=await chrome.storage.local.get(["geminiApiKey"]);if(n.geminiApiKey)G(n.geminiApiKey);else return{error:"AI not initialized."}}const t=e.split(",")[1]||e,r=`Describe this image for a screen reader user (alt text). 
Be concise, descriptive, and focus on the essential information. 
Provide 3 distinct options.
Format as JSON: { "options": ["Option 1", "Option 2", "Option 3"] }`;try{const i=(await E.getGenerativeModel({model:"gemini-1.5-flash"}).generateContent([r,{inlineData:{data:t,mimeType:"image/jpeg"}}])).response.text();try{const a=q(i);return JSON.parse(a)}catch{return{options:[i]}}}catch(n){return console.error("AI Vision Error:",n),{error:"Failed to generate alt text."}}},fr=async(e,t,r=null)=>{if(!E){const o=await chrome.storage.local.get(["geminiApiKey"]);if(o.geminiApiKey)G(o.geminiApiKey);else return{error:"AI not initialized."}}let n="";r&&(n=`
Keyboard Navigation Data:
- Overall Score: ${r.overallScore}%
- Total Issues: ${r.totalIssues}
- Major Failures: ${Object.entries(r.tests).filter(([o,i])=>!i.passed).map(([o,i])=>`${o} (${i.issues.length} issues)`).join(", ")}
`);const s=`You are an expert accessibility auditor. Analyze this page's accessibility based on both structural scans and manual keyboard navigation tests:

Page URL: ${t.url}
Structural Issues Found: ${e.length}
Issue Types: ${e.map(o=>o.id).join(", ")}
${n}

Provide a comprehensive assessment including:
1. Overall accessibility score (0-100)
2. Top 3 priority issues to fix (merging structural and keyboard findings)
3. Systematic patterns you notice in the implementation
4. Quick wins (specific, high-impact fixes)
5. A concise executive summary

Format as JSON: {
  "score": number,
  "priorities": ["high priority issue 1", "high priority issue 2", "high priority issue 3"],
  "patterns": ["systematic problem 1", "systematic problem 2"],
  "quickWins": ["easy fix 1", "easy fix 2"],
  "summary": "professional executive summary"
}`;try{const o=await Q(s);if(!o)throw new Error("No response from AI");const i=o.text(),a=q(i);return JSON.parse(a)}catch(o){return console.error("AI Analysis Error:",o),{error:"Failed to analyze page. AI quota may be exceeded."}}},pr=async e=>{if(!E||e.length===0)return{patterns:[]};const t=e.map(n=>({id:n.id,impact:n.impact,count:n.nodes.length})),r=`Analyze these accessibility issues and identify patterns:
${JSON.stringify(t,null,2)}

Identify:
1. Repeated issues that suggest systematic problems
2. Related issues that share root causes
3. Template or component-level problems

Format as JSON: {
  "patterns": [
    {"type": "pattern name", "issues": ["id1", "id2"], "suggestion": "how to fix systematically"}
  ]
}`;try{const n=await Q(r);if(!n)throw new Error("No response from AI");const s=n.text(),o=q(s);return JSON.parse(o)}catch(n){return console.error("Pattern Detection Error:",n),{patterns:[]}}},mr=async e=>{if(!E||e.length===0)return{priorities:[]};const t=`Rank these accessibility issues by priority for fixing:
${e.map((r,n)=>`${n+1}. ${r.help} (${r.impact}, ${r.nodes.length} occurrences)`).join(`
`)}

Consider:
- User impact
- Number of affected elements
- Severity level
- Ease of fixing

Return top 5 priorities with reasoning.
Format as JSON: {
  "priorities": [
    {"index": number, "reason": "why this is priority"}
  ]
}`;try{const r=await Q(t);if(!r)throw new Error("No response from AI");const n=r.text(),s=q(n);return JSON.parse(s)}catch(r){return console.error("Priority Ranking Error:",r),{priorities:[]}}},N="0.37.0";let Ue=!1,D,Ze,et,fe,tt,rt,nt,st,ot;function hr(e,t={auto:!1}){if(Ue)throw new Error(`you must \`import 'groq-sdk/shims/${e.kind}'\` before importing anything else from groq-sdk`);if(D)throw new Error(`can't \`import 'groq-sdk/shims/${e.kind}'\` after \`import 'groq-sdk/shims/${D}'\``);Ue=t.auto,D=e.kind,Ze=e.fetch,et=e.FormData,fe=e.File,tt=e.ReadableStream,rt=e.getMultipartRequestOptions,nt=e.getDefaultAgent,st=e.fileFromPath,ot=e.isFsReadStream}class gr{constructor(t){this.body=t}get[Symbol.toStringTag](){return"MultipartBody"}}function yr({manuallyImported:e}={}){const t=e?"You may need to use polyfills":"Add one of these imports before your first `import … from 'groq-sdk'`:\n- `import 'groq-sdk/shims/node'` (if you're running on Node)\n- `import 'groq-sdk/shims/web'` (otherwise)\n";let r,n,s,o;try{r=fetch,n=Request,s=Response,o=Headers}catch(i){throw new Error(`this environment is missing the following Web Fetch API type: ${i.message}. ${t}`)}return{kind:"web",fetch:r,Request:n,Response:s,Headers:o,FormData:typeof FormData<"u"?FormData:class{constructor(){throw new Error(`file uploads aren't supported in this environment yet as 'FormData' is undefined. ${t}`)}},Blob:typeof Blob<"u"?Blob:class{constructor(){throw new Error(`file uploads aren't supported in this environment yet as 'Blob' is undefined. ${t}`)}},File:typeof File<"u"?File:class{constructor(){throw new Error(`file uploads aren't supported in this environment yet as 'File' is undefined. ${t}`)}},ReadableStream:typeof ReadableStream<"u"?ReadableStream:class{constructor(){throw new Error(`streaming isn't supported in this environment yet as 'ReadableStream' is undefined. ${t}`)}},getMultipartRequestOptions:async(i,a)=>({...a,body:new gr(i)}),getDefaultAgent:i=>{},fileFromPath:()=>{throw new Error("The `fileFromPath` function is only supported in Node. See the README for more details: https://www.github.com/groq/groq-typescript#file-uploads")},isFsReadStream:i=>!1}}const it=()=>{D||hr(yr(),{auto:!0})};it();class w extends Error{}class y extends w{constructor(t,r,n,s){super(`${y.makeMessage(t,r,n)}`),this.status=t,this.headers=s,this.error=r}static makeMessage(t,r,n){const s=r?.message?typeof r.message=="string"?r.message:JSON.stringify(r.message):r?JSON.stringify(r):n;return t&&s?`${t} ${s}`:t?`${t} status code (no body)`:s||"(no status code or body)"}static generate(t,r,n,s){if(!t||!s)return new Z({message:n,cause:he(r)});const o=r;return t===400?new ct(t,o,n,s):t===401?new lt(t,o,n,s):t===403?new ut(t,o,n,s):t===404?new dt(t,o,n,s):t===409?new ft(t,o,n,s):t===422?new pt(t,o,n,s):t===429?new mt(t,o,n,s):t>=500?new ht(t,o,n,s):new y(t,o,n,s)}}class pe extends y{constructor({message:t}={}){super(void 0,void 0,t||"Request was aborted.",void 0)}}class Z extends y{constructor({message:t,cause:r}){super(void 0,void 0,t||"Connection error.",void 0),r&&(this.cause=r)}}class at extends Z{constructor({message:t}={}){super({message:t??"Request timed out."})}}class ct extends y{}class lt extends y{}class ut extends y{}class dt extends y{}class ft extends y{}class pt extends y{}class mt extends y{}class ht extends y{}class k{constructor(t,r){this.iterator=t,this.controller=r}static fromSSEResponse(t,r){let n=!1;const s=new wr;async function*o(){if(!t.body)throw r.abort(),new w("Attempted to iterate over a response with no body");const a=new _,c=Fe(t.body);for await(const u of c)for(const l of a.decode(u)){const d=s.decode(l);d&&(yield d)}for(const u of a.flush()){const l=s.decode(u);l&&(yield l)}}async function*i(){if(n)throw new Error("Cannot iterate over a consumed stream, use `.tee()` to split the stream.");n=!0;let a=!1;try{for await(const c of o())if(!a){if(c.data.startsWith("[DONE]")){a=!0;continue}if(c.event===null||c.event==="error"){let u;try{u=JSON.parse(c.data)}catch(l){throw console.error("Could not parse message into JSON:",c.data),console.error("From chunk:",c.raw),l}if(u&&u.error)throw new y(u.error.status_code,u.error,u.error.message,void 0);yield u}}a=!0}catch(c){if(c instanceof Error&&c.name==="AbortError")return;throw c}finally{a||r.abort()}}return new k(i,r)}static fromReadableStream(t,r){let n=!1;async function*s(){const i=new _,a=Fe(t);for await(const c of a)for(const u of i.decode(c))yield u;for(const c of i.flush())yield c}async function*o(){if(n)throw new Error("Cannot iterate over a consumed stream, use `.tee()` to split the stream.");n=!0;let i=!1;try{for await(const a of s())i||a&&(yield JSON.parse(a));i=!0}catch(a){if(a instanceof Error&&a.name==="AbortError")return;throw a}finally{i||r.abort()}}return new k(o,r)}[Symbol.asyncIterator](){return this.iterator()}tee(){const t=[],r=[],n=this.iterator(),s=o=>({next:()=>{if(o.length===0){const i=n.next();t.push(i),r.push(i)}return o.shift()}});return[new k(()=>s(t),this.controller),new k(()=>s(r),this.controller)]}toReadableStream(){const t=this;let r;const n=new TextEncoder;return new tt({async start(){r=t[Symbol.asyncIterator]()},async pull(s){try{const{value:o,done:i}=await r.next();if(i)return s.close();const a=n.encode(JSON.stringify(o)+`
`);s.enqueue(a)}catch(o){s.error(o)}},async cancel(){await r.return?.()}})}}class wr{constructor(){this.event=null,this.data=[],this.chunks=[]}decode(t){if(t.endsWith("\r")&&(t=t.substring(0,t.length-1)),!t){if(!this.event&&!this.data.length)return null;const o={event:this.event,data:this.data.join(`
`),raw:this.chunks};return this.event=null,this.data=[],this.chunks=[],o}if(this.chunks.push(t),t.startsWith(":"))return null;let[r,n,s]=br(t,":");return s.startsWith(" ")&&(s=s.substring(1)),r==="event"?this.event=s:r==="data"&&this.data.push(s),null}}class _{constructor(){this.buffer=[],this.trailingCR=!1}decode(t){let r=this.decodeText(t);if(this.trailingCR&&(r="\r"+r,this.trailingCR=!1),r.endsWith("\r")&&(this.trailingCR=!0,r=r.slice(0,-1)),!r)return[];const n=_.NEWLINE_CHARS.has(r[r.length-1]||"");let s=r.split(_.NEWLINE_REGEXP);return s.length===1&&!n?(this.buffer.push(s[0]),[]):(this.buffer.length>0&&(s=[this.buffer.join("")+s[0],...s.slice(1)],this.buffer=[]),n||(this.buffer=[s.pop()||""]),s)}decodeText(t){if(t==null)return"";if(typeof t=="string")return t;if(typeof Buffer<"u"){if(t instanceof Buffer)return t.toString();if(t instanceof Uint8Array)return Buffer.from(t).toString();throw new w(`Unexpected: received non-Uint8Array (${t.constructor.name}) stream chunk in an environment with a global "Buffer" defined, which this library assumes to be Node. Please report this error.`)}if(typeof TextDecoder<"u"){if(t instanceof Uint8Array||t instanceof ArrayBuffer)return this.textDecoder??(this.textDecoder=new TextDecoder("utf8")),this.textDecoder.decode(t);throw new w(`Unexpected: received non-Uint8Array/ArrayBuffer (${t.constructor.name}) in a web platform. Please report this error.`)}throw new w("Unexpected: neither Buffer nor TextDecoder are available as globals. Please report this error.")}flush(){if(!this.buffer.length&&!this.trailingCR)return[];const t=[this.buffer.join("")];return this.buffer=[],this.trailingCR=!1,t}}_.NEWLINE_CHARS=new Set([`
`,"\r","\v","\f","","","","","\u2028","\u2029"]);_.NEWLINE_REGEXP=/\r\n|[\n\r\x0b\x0c\x1c\x1d\x1e\x85\u2028\u2029]/g;function br(e,t){const r=e.indexOf(t);return r!==-1?[e.substring(0,r),t,e.substring(r+t.length)]:[e,"",""]}function Fe(e){if(e[Symbol.asyncIterator])return e;const t=e.getReader();return{async next(){try{const r=await t.read();return r?.done&&t.releaseLock(),r}catch(r){throw t.releaseLock(),r}},async return(){const r=t.cancel();return t.releaseLock(),await r,{done:!0,value:void 0}},[Symbol.asyncIterator](){return this}}}const gt=e=>e!=null&&typeof e=="object"&&typeof e.url=="string"&&typeof e.blob=="function",yt=e=>e!=null&&typeof e=="object"&&typeof e.name=="string"&&typeof e.lastModified=="number"&&ee(e),ee=e=>e!=null&&typeof e=="object"&&typeof e.size=="number"&&typeof e.type=="string"&&typeof e.text=="function"&&typeof e.slice=="function"&&typeof e.arrayBuffer=="function",Er=e=>yt(e)||gt(e)||ot(e);async function wt(e,t,r){if(e=await e,yt(e))return e;if(gt(e)){const s=await e.blob();t||(t=new URL(e.url).pathname.split(/[\\/]/).pop()??"unknown_file");const o=ee(s)?[await s.arrayBuffer()]:[s];return new fe(o,t,r)}const n=await Ar(e);if(t||(t=xr(e)??"unknown_file"),!r?.type){const s=n[0]?.type;typeof s=="string"&&(r={...r,type:s})}return new fe(n,t,r)}async function Ar(e){let t=[];if(typeof e=="string"||ArrayBuffer.isView(e)||e instanceof ArrayBuffer)t.push(e);else if(ee(e))t.push(await e.arrayBuffer());else if(Sr(e))for await(const r of e)t.push(r);else throw new Error(`Unexpected data type: ${typeof e}; constructor: ${e?.constructor?.name}; props: ${vr(e)}`);return t}function vr(e){return`[${Object.getOwnPropertyNames(e).map(r=>`"${r}"`).join(", ")}]`}function xr(e){return ue(e.name)||ue(e.filename)||ue(e.path)?.split(/[\\/]/).pop()}const ue=e=>{if(typeof e=="string")return e;if(typeof Buffer<"u"&&e instanceof Buffer)return String(e)},Sr=e=>e!=null&&typeof e=="object"&&typeof e[Symbol.asyncIterator]=="function",Ge=e=>e&&typeof e=="object"&&e.body&&e[Symbol.toStringTag]==="MultipartBody",we=async e=>{const t=await Rr(e.body);return rt(t,e)},Rr=async e=>{const t=new et;return await Promise.all(Object.entries(e||{}).map(([r,n])=>me(t,r,n))),t},me=async(e,t,r)=>{if(r!==void 0){if(r==null)throw new TypeError(`Received null for "${t}"; to pass null in FormData, you must use the string 'null'`);if(typeof r=="string"||typeof r=="number"||typeof r=="boolean")e.append(t,String(r));else if(Er(r)){const n=await wt(r);e.append(t,n)}else if(Array.isArray(r))await Promise.all(r.map(n=>me(e,t+"[]",n)));else if(typeof r=="object")await Promise.all(Object.entries(r).map(([n,s])=>me(e,`${t}[${n}]`,s)));else throw new TypeError(`Invalid value given to form, expected a string, number, boolean, object, Array, File or Blob but got ${r} instead`)}};var bt={},Ir=function(e,t,r,n,s){if(typeof t=="function"?e!==t||!0:!t.has(e))throw new TypeError("Cannot write private member to an object whose class did not declare it");return t.set(e,r),r},Or=function(e,t,r,n){if(typeof t=="function"?e!==t||!0:!t.has(e))throw new TypeError("Cannot read private member from an object whose class did not declare it");return t.get(e)},W;it();async function Et(e){const{response:t}=e;if(e.options.stream)return P("response",t.status,t.url,t.headers,t.body),e.options.__streamClass?e.options.__streamClass.fromSSEResponse(t,e.controller):k.fromSSEResponse(t,e.controller);if(t.status===204)return null;if(e.options.__binaryResponse)return t;const n=t.headers.get("content-type")?.split(";")[0]?.trim();if(n?.includes("application/json")||n?.endsWith("+json")){const i=await t.json();return P("response",t.status,t.url,t.headers,i),i}const o=await t.text();return P("response",t.status,t.url,t.headers,o),o}class te extends Promise{constructor(t,r=Et){super(n=>{n(null)}),this.responsePromise=t,this.parseResponse=r}_thenUnwrap(t){return new te(this.responsePromise,async r=>t(await this.parseResponse(r),r))}asResponse(){return this.responsePromise.then(t=>t.response)}async withResponse(){const[t,r]=await Promise.all([this.parse(),this.asResponse()]);return{data:t,response:r}}parse(){return this.parsedPromise||(this.parsedPromise=this.responsePromise.then(this.parseResponse)),this.parsedPromise}then(t,r){return this.parse().then(t,r)}catch(t){return this.parse().catch(t)}finally(t){return this.parse().finally(t)}}class _r{constructor({baseURL:t,baseURLOverridden:r,maxRetries:n=2,timeout:s=6e4,httpAgent:o,fetch:i}){W.set(this,void 0),this.baseURL=t,Ir(this,W,r),this.maxRetries=de("maxRetries",n),this.timeout=de("timeout",s),this.httpAgent=o,this.fetch=i??Ze}authHeaders(t){return{}}defaultHeaders(t){return{Accept:"application/json",...["head","get"].includes(t.method)?{}:{"Content-Type":"application/json"},"User-Agent":this.getUserAgent(),...kr(),...this.authHeaders(t)}}validateHeaders(t,r){}defaultIdempotencyKey(){return`stainless-node-retry-${Fr()}`}get(t,r){return this.methodRequest("get",t,r)}post(t,r){return this.methodRequest("post",t,r)}patch(t,r){return this.methodRequest("patch",t,r)}put(t,r){return this.methodRequest("put",t,r)}delete(t,r){return this.methodRequest("delete",t,r)}methodRequest(t,r,n){return this.request(Promise.resolve(n).then(async s=>{const o=s&&ee(s?.body)?new DataView(await s.body.arrayBuffer()):s?.body instanceof DataView?s.body:s?.body instanceof ArrayBuffer?new DataView(s.body):s&&ArrayBuffer.isView(s?.body)?new DataView(s.body.buffer):s?.body;return{method:t,path:r,...s,body:o}}))}getAPIList(t,r,n){return this.requestAPIList(r,{method:"get",path:t,...n})}calculateContentLength(t){if(typeof t=="string"){if(typeof Buffer<"u")return Buffer.byteLength(t,"utf8").toString();if(typeof TextEncoder<"u")return new TextEncoder().encode(t).length.toString()}else if(ArrayBuffer.isView(t))return t.byteLength.toString();return null}async buildRequest(t,{retryCount:r=0}={}){const n={...t},{method:s,path:o,query:i,defaultBaseURL:a,headers:c={}}=n,u=ArrayBuffer.isView(n.body)||n.__binaryRequest&&typeof n.body=="string"?n.body:Ge(n.body)?n.body.body:n.body?JSON.stringify(n.body,null,2):null,l=this.calculateContentLength(u),d=this.buildURL(o,i,a);"timeout"in n&&de("timeout",n.timeout),n.timeout=n.timeout??this.timeout;const f=n.httpAgent??this.httpAgent??nt(d),p=n.timeout+1e3;typeof f?.options?.timeout=="number"&&p>(f.options.timeout??0)&&(f.options.timeout=p),this.idempotencyHeader&&s!=="get"&&(t.idempotencyKey||(t.idempotencyKey=this.defaultIdempotencyKey()),c[this.idempotencyHeader]=t.idempotencyKey);const h=this.buildHeaders({options:n,headers:c,contentLength:l,retryCount:r});return{req:{method:s,...u&&{body:u},headers:h,...f&&{agent:f},signal:n.signal??null},url:d,timeout:n.timeout}}buildHeaders({options:t,headers:r,contentLength:n,retryCount:s}){const o={};n&&(o["content-length"]=n);const i=this.defaultHeaders(t);return Ke(o,i),Ke(o,r),Ge(t.body)&&D!=="node"&&delete o["content-type"],J(i,"x-stainless-retry-count")===void 0&&J(r,"x-stainless-retry-count")===void 0&&(o["x-stainless-retry-count"]=String(s)),J(i,"x-stainless-timeout")===void 0&&J(r,"x-stainless-timeout")===void 0&&t.timeout&&(o["x-stainless-timeout"]=String(Math.trunc(t.timeout/1e3))),this.validateHeaders(o,r),o}async prepareOptions(t){}async prepareRequest(t,{url:r,options:n}){}parseHeaders(t){return t?Symbol.iterator in t?Object.fromEntries(Array.from(t).map(r=>[...r])):{...t}:{}}makeStatusError(t,r,n,s){return y.generate(t,r,n,s)}request(t,r=null){return new te(this.makeRequest(t,r))}async makeRequest(t,r){const n=await t,s=n.maxRetries??this.maxRetries;r==null&&(r=s),await this.prepareOptions(n);const{req:o,url:i,timeout:a}=await this.buildRequest(n,{retryCount:s-r});if(await this.prepareRequest(o,{url:i,options:n}),P("request",i,n,o.headers),n.signal?.aborted)throw new pe;const c=new AbortController,u=await this.fetchWithTimeout(i,o,a,c).catch(he);if(u instanceof Error){if(n.signal?.aborted)throw new pe;if(r)return this.retryRequest(n,r);throw u.name==="AbortError"?new at:new Z({cause:u})}const l=Tr(u.headers);if(!u.ok){if(r&&this.shouldRetry(u)){const le=`retrying, ${r} attempts remaining`;return P(`response (error; ${le})`,u.status,i,l),this.retryRequest(n,r,l)}const d=await u.text().catch(le=>he(le).message),f=Pr(d),p=f?void 0:d;throw P(`response (error; ${r?"(error; no more retries left)":"(error; not retryable)"})`,u.status,i,l,p),this.makeStatusError(u.status,f,p,l)}return{response:u,options:n,controller:c}}requestAPIList(t,r){const n=this.makeRequest(r,null);return new Cr(this,n,t)}buildURL(t,r,n){const s=!Or(this,W)&&n||this.baseURL,o=Lr(t)?new URL(t):new URL(s+(s.endsWith("/")&&t.startsWith("/")?t.slice(1):t)),i=this.defaultQuery();return jr(i)||(r={...i,...r}),typeof r=="object"&&r&&!Array.isArray(r)&&(o.search=this.stringifyQuery(r)),o.toString()}stringifyQuery(t){return Object.entries(t).filter(([r,n])=>typeof n<"u").map(([r,n])=>{if(typeof n=="string"||typeof n=="number"||typeof n=="boolean")return`${encodeURIComponent(r)}=${encodeURIComponent(n)}`;if(n===null)return`${encodeURIComponent(r)}=`;throw new w(`Cannot stringify type ${typeof n}; Expected string, number, boolean, or null. If you need to pass nested query parameters, you can manually encode them, e.g. { query: { 'foo[key1]': value1, 'foo[key2]': value2 } }, and please open a GitHub issue requesting better support for your use case.`)}).join("&")}async fetchWithTimeout(t,r,n,s){const{signal:o,...i}=r||{};o&&o.addEventListener("abort",()=>s.abort());const a=setTimeout(()=>s.abort(),n),c={signal:s.signal,...i};return c.method&&(c.method=c.method.toUpperCase()),this.fetch.call(void 0,t,c).finally(()=>{clearTimeout(a)})}shouldRetry(t){const r=t.headers.get("x-should-retry");return r==="true"?!0:r==="false"?!1:t.status===408||t.status===409||t.status===429||t.status>=500}async retryRequest(t,r,n){let s;const o=n?.["retry-after-ms"];if(o){const a=parseFloat(o);Number.isNaN(a)||(s=a)}const i=n?.["retry-after"];if(i&&!s){const a=parseFloat(i);Number.isNaN(a)?s=Date.parse(i)-Date.now():s=a*1e3}if(!(s&&0<=s&&s<60*1e3)){const a=t.maxRetries??this.maxRetries;s=this.calculateDefaultRetryTimeoutMillis(r,a)}return await Dr(s),this.makeRequest(t,r-1)}calculateDefaultRetryTimeoutMillis(t,r){const o=r-t,i=Math.min(.5*Math.pow(2,o),8),a=1-Math.random()*.25;return i*a*1e3}getUserAgent(){return`${this.constructor.name}/JS ${N}`}}W=new WeakMap;class Cr extends te{constructor(t,r,n){super(r,async s=>new n(t,s.response,await Et(s),s.options))}async*[Symbol.asyncIterator](){const t=await this;for await(const r of t)yield r}}const Tr=e=>new Proxy(Object.fromEntries(e.entries()),{get(t,r){const n=r.toString();return t[n.toLowerCase()]||t[n]}}),$r=()=>{if(typeof Deno<"u"&&Deno.build!=null)return{"X-Stainless-Lang":"js","X-Stainless-Package-Version":N,"X-Stainless-OS":Be(Deno.build.os),"X-Stainless-Arch":qe(Deno.build.arch),"X-Stainless-Runtime":"deno","X-Stainless-Runtime-Version":typeof Deno.version=="string"?Deno.version:Deno.version?.deno??"unknown"};if(typeof EdgeRuntime<"u")return{"X-Stainless-Lang":"js","X-Stainless-Package-Version":N,"X-Stainless-OS":"Unknown","X-Stainless-Arch":`other:${EdgeRuntime}`,"X-Stainless-Runtime":"edge","X-Stainless-Runtime-Version":process.version};if(Object.prototype.toString.call(typeof process<"u"?process:0)==="[object process]")return{"X-Stainless-Lang":"js","X-Stainless-Package-Version":N,"X-Stainless-OS":Be(process.platform),"X-Stainless-Arch":qe(process.arch),"X-Stainless-Runtime":"node","X-Stainless-Runtime-Version":process.version};const e=Nr();return e?{"X-Stainless-Lang":"js","X-Stainless-Package-Version":N,"X-Stainless-OS":"Unknown","X-Stainless-Arch":"unknown","X-Stainless-Runtime":`browser:${e.browser}`,"X-Stainless-Runtime-Version":e.version}:{"X-Stainless-Lang":"js","X-Stainless-Package-Version":N,"X-Stainless-OS":"Unknown","X-Stainless-Arch":"unknown","X-Stainless-Runtime":"unknown","X-Stainless-Runtime-Version":"unknown"}};function Nr(){if(typeof navigator>"u"||!navigator)return null;const e=[{key:"edge",pattern:/Edge(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/},{key:"ie",pattern:/MSIE(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/},{key:"ie",pattern:/Trident(?:.*rv\:(\d+)\.(\d+)(?:\.(\d+))?)?/},{key:"chrome",pattern:/Chrome(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/},{key:"firefox",pattern:/Firefox(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/},{key:"safari",pattern:/(?:Version\W+(\d+)\.(\d+)(?:\.(\d+))?)?(?:\W+Mobile\S*)?\W+Safari/}];for(const{key:t,pattern:r}of e){const n=r.exec(navigator.userAgent);if(n){const s=n[1]||0,o=n[2]||0,i=n[3]||0;return{browser:t,version:`${s}.${o}.${i}`}}}return null}const qe=e=>e==="x32"?"x32":e==="x86_64"||e==="x64"?"x64":e==="arm"?"arm":e==="aarch64"||e==="arm64"?"arm64":e?`other:${e}`:"unknown",Be=e=>(e=e.toLowerCase(),e.includes("ios")?"iOS":e==="android"?"Android":e==="darwin"?"MacOS":e==="win32"?"Windows":e==="freebsd"?"FreeBSD":e==="openbsd"?"OpenBSD":e==="linux"?"Linux":e?`Other:${e}`:"Unknown");let ze;const kr=()=>ze??(ze=$r()),Pr=e=>{try{return JSON.parse(e)}catch{return}},Mr=/^[a-z][a-z0-9+.-]*:/i,Lr=e=>Mr.test(e),Dr=e=>new Promise(t=>setTimeout(t,e)),de=(e,t)=>{if(typeof t!="number"||!Number.isInteger(t))throw new w(`${e} must be an integer`);if(t<0)throw new w(`${e} must be a positive integer`);return t},he=e=>{if(e instanceof Error)return e;if(typeof e=="object"&&e!==null)try{return new Error(JSON.stringify(e))}catch{}return new Error(e)},He=e=>{if(typeof process<"u")return bt?.[e]?.trim()??void 0;if(typeof Deno<"u")return Deno.env?.get?.(e)?.trim()};function jr(e){if(!e)return!0;for(const t in e)return!1;return!0}function Ur(e,t){return Object.prototype.hasOwnProperty.call(e,t)}function Ke(e,t){for(const r in t){if(!Ur(t,r))continue;const n=r.toLowerCase();if(!n)continue;const s=t[r];s===null?delete e[n]:s!==void 0&&(e[n]=s)}}function P(e,...t){typeof process<"u"&&bt?.DEBUG==="true"&&console.log(`Groq:DEBUG:${e}`,...t)}const Fr=()=>"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,e=>{const t=Math.random()*16|0;return(e==="x"?t:t&3|8).toString(16)}),Gr=()=>typeof window<"u"&&typeof window.document<"u"&&typeof navigator<"u",qr=e=>typeof e?.get=="function",J=(e,t)=>{const r=t.toLowerCase();if(qr(e)){const n=t[0]?.toUpperCase()+t.substring(1).replace(/([^\w])(\w)/g,(s,o,i)=>o+i.toUpperCase());for(const s of[t,r,t.toUpperCase(),n]){const o=e.get(s);if(o)return o}}for(const[n,s]of Object.entries(e))if(n.toLowerCase()===r)return Array.isArray(s)?(s.length<=1||console.warn(`Received ${s.length} entries for the ${t} header, using the first entry.`),s[0]):s};class b{constructor(t){this._client=t}}class At extends b{create(t,r){return this._client.post("/openai/v1/audio/speech",{body:t,...r,headers:{Accept:"audio/wav",...r?.headers},__binaryResponse:!0})}}class vt extends b{create(t,r){return this._client.post("/openai/v1/audio/transcriptions",we({body:t,...r}))}}class xt extends b{create(t,r){return this._client.post("/openai/v1/audio/translations",we({body:t,...r}))}}class B extends b{constructor(){super(...arguments),this.speech=new At(this._client),this.transcriptions=new vt(this._client),this.translations=new xt(this._client)}}B.Speech=At;B.Transcriptions=vt;B.Translations=xt;class St extends b{create(t,r){return this._client.post("/openai/v1/batches",{body:t,...r})}retrieve(t,r){return this._client.get(`/openai/v1/batches/${t}`,r)}list(t){return this._client.get("/openai/v1/batches",t)}cancel(t,r){return this._client.post(`/openai/v1/batches/${t}/cancel`,r)}}let Rt=class extends b{create(t,r){return this._client.post("/openai/v1/chat/completions",{body:t,...r,stream:t.stream??!1})}};class be extends b{constructor(){super(...arguments),this.completions=new Rt(this._client)}}be.Completions=Rt;class It extends b{}class Ot extends b{create(t,r){return this._client.post("/openai/v1/embeddings",{body:t,...r})}}class _t extends b{create(t,r){return this._client.post("/openai/v1/files",we({body:t,...r}))}list(t){return this._client.get("/openai/v1/files",t)}delete(t,r){return this._client.delete(`/openai/v1/files/${t}`,r)}content(t,r){return this._client.get(`/openai/v1/files/${t}/content`,{...r,headers:{Accept:"application/octet-stream",...r?.headers},__binaryResponse:!0})}info(t,r){return this._client.get(`/openai/v1/files/${t}`,r)}}class Ct extends b{retrieve(t,r){return this._client.get(`/openai/v1/models/${t}`,r)}list(t){return this._client.get("/openai/v1/models",t)}delete(t,r){return this._client.delete(`/openai/v1/models/${t}`,r)}}var Tt,$t;class m extends _r{constructor({baseURL:t=He("GROQ_BASE_URL"),apiKey:r=He("GROQ_API_KEY"),...n}={}){if(r===void 0)throw new w("The GROQ_API_KEY environment variable is missing or empty; either provide it, or instantiate the Groq client with an apiKey option, like new Groq({ apiKey: 'My API Key' }).");const s={apiKey:r,...n,baseURL:t||"https://api.groq.com"};if(!s.dangerouslyAllowBrowser&&Gr())throw new w(`It looks like you're running in a browser-like environment.

This is disabled by default, as it risks exposing your secret API credentials to attackers.
If you understand the risks and have appropriate mitigations in place,
you can set the \`dangerouslyAllowBrowser\` option to \`true\`, e.g.,

new Groq({ apiKey, dangerouslyAllowBrowser: true })`);super({baseURL:s.baseURL,baseURLOverridden:t?t!=="https://api.groq.com":!1,timeout:s.timeout??6e4,httpAgent:s.httpAgent,maxRetries:s.maxRetries,fetch:s.fetch}),Tt.add(this),this.completions=new It(this),this.chat=new be(this),this.embeddings=new Ot(this),this.audio=new B(this),this.models=new Ct(this),this.batches=new St(this),this.files=new _t(this),this._options=s,this.apiKey=r}defaultQuery(){return this._options.defaultQuery}defaultHeaders(t){return{...super.defaultHeaders(t),...this._options.defaultHeaders}}authHeaders(t){return{Authorization:`Bearer ${this.apiKey}`}}}$t=m,Tt=new WeakSet;m.Groq=$t;m.DEFAULT_TIMEOUT=6e4;m.GroqError=w;m.APIError=y;m.APIConnectionError=Z;m.APIConnectionTimeoutError=at;m.APIUserAbortError=pe;m.NotFoundError=dt;m.ConflictError=ft;m.RateLimitError=mt;m.BadRequestError=ct;m.AuthenticationError=lt;m.InternalServerError=ht;m.PermissionDeniedError=ut;m.UnprocessableEntityError=pt;m.toFile=wt;m.fileFromPath=st;m.Completions=It;m.Chat=be;m.Embeddings=Ot;m.Audio=B;m.Models=Ct;m.Batches=St;m.Files=_t;let C=null;const re=e=>{C=new m({apiKey:e,dangerouslyAllowBrowser:!0}),chrome.storage.local.set({groqApiKey:e})};chrome.storage.local.get(["groqApiKey"],e=>{e.groqApiKey&&re(e.groqApiKey)});const ne=e=>{const t=e.indexOf("{");if(t===-1)return e;let r=0,n=-1;for(let s=t;s<e.length;s++)if(e[s]==="{")r++;else if(e[s]==="}"&&(r--,r===0)){n=s;break}return n!==-1?e.substring(t,n+1):e},se=async(e,t={})=>{if(!C)throw new Error("Groq API not initialized");const{groqModel:r}=await chrome.storage.local.get(["groqModel"]),n=r||"llama-3.3-70b-versatile";return(await C.chat.completions.create({messages:[{role:"user",content:e}],model:n,temperature:t.temperature||.7,max_tokens:t.maxTokens||2048})).choices[0]?.message?.content||""},Br=async(e,t)=>{if(!C){const n=await chrome.storage.local.get(["groqApiKey"]);if(n.groqApiKey)re(n.groqApiKey);else return{error:"Groq API not initialized. Please provide API Key."}}const r=`
    You are an expert accessibility developer.
    The following HTML snippet has an accessibility error:
    
    HTML: \`${t.substring(0,1e3)}${t.length>1e3?"...":""}\`
    Error: ${e.help} (${e.id})
    Impact: ${e.impact}
    
    Explain the issue in simple terms and provide a corrected version of the code snippet.
    ALSO provide a structured "remediation" object to programmatically fix the issue if possible.
    
    Supported remediation types:
    - "setAttribute": { "type": "setAttribute", "target": "selector", "attribute": "name", "value": "value" }
    - "removeAttribute": { "type": "removeAttribute", "target": "selector", "attribute": "name" }
    - "setText": { "type": "setText", "target": "selector", "value": "text content" }
    - "replaceElement": { "type": "replaceElement", "target": "selector", "html": "new outer HTML" }

    Format the response as JSON:
    {
      "explanation": "Simple explanation...",
      "fix": "Corrected HTML snippet...",
      "remediation": { "type": "setAttribute", ... } // MUST include valid 'type'
    }
    
    IMPORTANT: 'remediation.type' is REQUIRED if remediation is provided.`;try{const n=await se(r);try{const s=ne(n.replace(/```json/g,"").replace(/```/g,"").trim()),o=JSON.parse(s);return o.remediation&&!["setAttribute","removeAttribute","setText","replaceElement"].includes(o.remediation.type)&&(console.warn("Invalid remediation type from Groq:",o.remediation.type),o.remediation=null),o}catch(s){return console.warn("Groq JSON parse error:",s,"Raw text:",n),{explanation:n,fix:"",remediation:null}}}catch(n){return console.error("Groq Error:",n),{error:"Failed to generate fix with Groq. Please check your API Key."}}},zr=async e=>({error:"Groq does not support image analysis. Please use Gemini for alt text suggestions."}),Hr=async(e,t)=>{if(!C){const n=await chrome.storage.local.get(["groqApiKey"]);if(n.groqApiKey)re(n.groqApiKey);else return{error:"Groq API not initialized."}}const r=`
You are an expert accessibility auditor. Analyze this page's accessibility:

Page URL: ${t.url}
Total Issues: ${e.length}
Issue Types: ${e.map(n=>n.id).join(", ")}

Provide:
1. Overall accessibility score (0-100)
2. Top 3 priority issues to fix
3. Patterns you notice
4. Quick wins (easy fixes with high impact)

Format as JSON: {
  "score": number,
  "priorities": ["issue1", "issue2", "issue3"],
  "patterns": ["pattern1", "pattern2"],
  "quickWins": ["win1", "win2"],
  "summary": "brief summary"
}
`;try{const n=await se(r),s=ne(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("Groq Analysis Error:",n),{error:"Failed to analyze page with Groq."}}},Kr=async e=>{if(!C||e.length===0)return{patterns:[]};const t=e.map(n=>({id:n.id,impact:n.impact,count:n.nodes.length})),r=`
Analyze these accessibility issues and identify patterns:
${JSON.stringify(t,null,2)}

Identify:
1. Repeated issues that suggest systematic problems
2. Related issues that share root causes
3. Template or component-level problems

Format as JSON: {
  "patterns": [
    {"type": "pattern name", "issues": ["id1", "id2"], "suggestion": "how to fix systematically"}
  ]
}
`;try{const n=await se(r),s=ne(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("Groq Pattern Detection Error:",n),{patterns:[]}}},Jr=async e=>{if(!C||e.length===0)return{priorities:[]};const t=`
Rank these accessibility issues by priority for fixing:
${e.map((r,n)=>`${n+1}. ${r.help} (${r.impact}, ${r.nodes.length} occurrences)`).join(`
`)}

Consider:
- User impact
- Number of affected elements
- Severity level
- Ease of fixing

Return top 5 priorities with reasoning.
Format as JSON: {
  "priorities": [
    {"index": number, "reason": "why this is priority"}
  ]
}
`;try{const r=await se(t),n=ne(r.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(n)}catch(r){return console.error("Groq Priority Ranking Error:",r),{priorities:[]}}};let T=null;const Yr="https://openrouter.ai/api/v1/chat/completions",Y="openai/gpt-3.5-turbo",oe=e=>{T=e,chrome.storage.local.set({openRouterApiKey:e})};chrome.storage.local.get(["openRouterApiKey"],e=>{e.openRouterApiKey&&oe(e.openRouterApiKey)});const ie=e=>{const t=e.match(/\{[\s\S]*\}/);return t?t[0]:e},z=async(e,t={})=>{if(!T)throw new Error("OpenRouter API not initialized");let r=t.model||Y;try{const n=await fetch(Yr,{method:"POST",headers:{Authorization:`Bearer ${T}`,"HTTP-Referer":chrome.runtime.getURL("/"),"X-Title":"AccessiSense Extension","Content-Type":"application/json"},body:JSON.stringify({model:r,messages:[{role:"user",content:e}],temperature:.3,max_tokens:1500})});if(!n.ok){let o=`HTTP ${n.status}`;try{const i=await n.json();o=i.error?.message||i.message||o,console.error("OpenRouter Error Response:",i)}catch{console.error("OpenRouter Response Text:",await n.text())}if(n.status===404&&r!==Y)return console.warn(`Model ${r} not found, falling back to ${Y}`),z(e,{...t,model:Y});throw new Error(`OpenRouter API Error: ${o}`)}const s=await n.json();if(s.error)throw new Error(`OpenRouter Error: ${s.error.message||JSON.stringify(s.error)}`);if(!s.choices||!s.choices[0]||!s.choices[0].message)throw console.error("Unexpected response format:",s),new Error("Unexpected response format from OpenRouter");return s.choices[0].message.content||""}catch(n){throw console.error("API Call Error:",n),n}},Vr=async(e,t)=>{if(!T){const s=await chrome.storage.local.get(["openRouterApiKey"]);if(s.openRouterApiKey)oe(s.openRouterApiKey);else return{error:"OpenRouter API not initialized. Please provide API Key."}}const n=`You are an accessibility expert. Fix this HTML accessibility error.

HTML: \`${t.substring(0,800)}\`
Error ID: ${e.id}
Error: ${e.help}
Impact: ${e.impact}

RESPOND ONLY WITH THIS JSON STRUCTURE, NO EXTRA TEXT:
{
  "explanation": "One sentence explaining what is wrong",
  "fix": "Corrected HTML code",
  "remediation": {
    "type": "setAttribute|removeAttribute|setText|replaceElement",
    "target": "CSS selector",
    "attribute": "attr name (if setAttribute/removeAttribute)",
    "value": "new value (if setAttribute/setText)",
    "html": "new HTML (if replaceElement)"
  }
}`;try{const s=await z(n);try{const o=ie(s.replace(/```json/g,"").replace(/```/g,"").trim()),i=JSON.parse(o);return i.remediation&&!["setAttribute","removeAttribute","setText","replaceElement"].includes(i.remediation.type)&&(i.remediation=null),i}catch(o){return console.error("JSON Parse Error:",o),{explanation:s,fix:"",remediation:null}}}catch(s){return console.error("OpenRouter Error:",s),{error:"Failed to generate fix with OpenRouter."}}},Wr=async e=>({error:"OpenRouter free models may not ensure vision support. Use Gemini."}),Xr=async(e,t)=>{if(!T){const s=await chrome.storage.local.get(["openRouterApiKey"]);if(s.openRouterApiKey)oe(s.openRouterApiKey);else return{error:"OpenRouter API not initialized."}}const n=`You are an accessibility auditor. Analyze these issues ONLY:
${e.slice(0,10).map(s=>`${s.id} (${s.impact}, ${s.nodes.length} occurrences)`).join(", ")}

Total issues: ${e.length}
Page: ${t.url}

RESPOND ONLY WITH THIS JSON:
{
  "score": 0-100,
  "priorities": ["issue_id_1", "issue_id_2", "issue_id_3"],
  "patterns": ["pattern description 1", "pattern description 2"],
  "quickWins": ["fix description 1", "fix description 2"],
  "summary": "One sentence summary"
}`;try{const s=await z(n),o=ie(s.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(o)}catch(s){return console.error("OpenRouter Analysis Error:",s),{error:"Failed to analyze page with OpenRouter."}}},Qr=async e=>{if(!T||e.length===0)return{patterns:[]};const r=`Identify patterns in these accessibility issues ONLY:
${e.slice(0,15).map(n=>`${n.id}: ${n.nodes.length} occurrences`).join(`
`)}

RESPOND ONLY WITH THIS JSON:
{
  "patterns": [
    {
      "type": "pattern name",
      "issues": ["id1", "id2"],
      "suggestion": "How to fix systematically"
    }
  ]
}`;try{const n=await z(r),s=ie(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("OpenRouter Pattern Detection Error:",n),{patterns:[]}}},Zr=async e=>{if(!T||e.length===0)return{priorities:[]};const r=`Rank these accessibility issues by fix priority:
${e.slice(0,15).map((n,s)=>`${s+1}. ${n.id}: ${n.help} (${n.impact}, ${n.nodes.length} occurrences)`).join(`
`)}

RESPOND ONLY WITH THIS JSON:
{
  "priorities": [
    {"index": 1, "issueId": "issue-id", "reason": "Why this is highest priority"},
    {"index": 2, "issueId": "issue-id", "reason": "Why this is second priority"}
  ]
}`;try{const n=await z(r),s=ie(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("OpenRouter Priority Ranking Error:",n),{priorities:[]}}};let A=null;const en="https://api.bytez.com/models/v2/openai/v1",Nt="openai/gpt-oss-120b";let X=Nt;const ae=e=>{A=e,chrome.storage.local.set({bytezApiKey:e}),chrome.storage.local.get(["bytezModel"],t=>{t.bytezModel&&(X=t.bytezModel)})};chrome.storage.local.get(["bytezApiKey","bytezModel"],e=>{e.bytezApiKey&&(A=e.bytezApiKey),e.bytezModel&&(X=e.bytezModel)});const ce=e=>{if(typeof e!="string")return JSON.stringify(e);const t=e.match(/\{[\s\S]*\}/);return t?t[0]:e},H=async(e,t={})=>{if(!A)throw new Error("Bytez API not initialized. Please provide a valid API key.");const r=await chrome.storage.local.get(["bytezModel"]);r.bytezModel&&(X=r.bytezModel);const n=t.model||X||Nt,s=`${en}/chat/completions`,o={model:n,messages:[{role:"user",content:e}],temperature:.7,max_tokens:2048,stream:!1};try{const i=await fetch(s,{method:"POST",headers:{Authorization:`Bearer ${A}`,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(o)});if(!i.ok){const u=await i.text();throw console.error(`API Response Status: ${i.status}`,u),new Error(`Bytez API Error: ${i.status} ${i.statusText}`)}const a=await i.json();return a.choices?.[0]?.message?.content||a.result?.content||a.output||a.message?.content||a.content||JSON.stringify(a)}catch(i){throw i}},tn=async(e,t)=>{if(!A){const s=await chrome.storage.local.get(["bytezApiKey"]);if(s.bytezApiKey)ae(s.bytezApiKey);else return{error:"Bytez API not initialized. Please provide API Key."}}const r=t.substring(0,300)+(t.length>300?"...":""),n=`Fix this accessibility issue:
Error: ${e.help}
Code: ${r}
Impact: ${e.impact}

Respond in JSON:
{"explanation": "brief fix explanation", "fix": "corrected code", "remediation": {"type": "setAttribute", "target": "selector", "attribute": "attr", "value": "val"}}`;try{const s=await H(n);try{const o=ce(s.replace(/```json/g,"").replace(/```/g,"").trim()),i=JSON.parse(o);return i.remediation&&!["setAttribute","removeAttribute","setText","replaceElement"].includes(i.remediation.type)&&(i.remediation=null),i}catch(o){return console.error("JSON Parse Error:",o),{explanation:s,fix:"",remediation:null,error:"Could not parse AI response as JSON"}}}catch(s){return console.error("Bytez Error:",s),{error:`Failed to generate fix: ${s.message}`}}},rn=async e=>{if(!A){const r=await chrome.storage.local.get(["bytezApiKey"]);if(r.bytezApiKey)ae(r.bytezApiKey);else return{error:"Bytez API not initialized."}}const t="Generate descriptive alt text (under 125 chars): Brief, descriptive text for screen readers.";try{return{altText:(await H(t)).trim()}}catch(r){return console.error("Bytez Alt Text Error:",r),{error:"Failed to generate alt text suggestion."}}},nn=async(e,t)=>{if(!A){const n=await chrome.storage.local.get(["bytezApiKey"]);if(n.bytezApiKey)ae(n.bytezApiKey);else return{error:"Bytez API not initialized."}}const r=`Audit accessibility issues on: ${t.url}
Total Issues: ${e.length}
Types: ${e.map(n=>n.id).join(", ")}

Respond JSON:
{"score": 75, "priorities": ["issue1", "issue2"], "patterns": ["pattern1"], "quickWins": ["fix1"], "summary": "brief text"}`;try{const n=await H(r),s=ce(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("Bytez Analysis Error:",n),{error:"Failed to analyze page",score:0,priorities:[],patterns:[],quickWins:[],summary:""}}},sn=async e=>{if(!A||e.length===0)return{patterns:[]};const t=e.map(n=>({id:n.id,impact:n.impact,count:n.nodes.length})),r=`Find patterns:
${JSON.stringify(t,null,2)}

Respond JSON:
{"patterns": [{"type": "name", "issues": ["id1"], "suggestion": "fix"}]}`;try{const n=await H(r),s=ce(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("Bytez Pattern Detection Error:",n),{patterns:[]}}},on=async e=>{if(!A||e.length===0)return{priorities:[]};const t=`Rank by priority:
${e.slice(0,10).map((r,n)=>`${n+1}. ${r.help} (${r.impact})`).join(`
`)}

Respond JSON:
{"priorities": [{"index": 0, "reason": "highest impact"}]}`;try{const r=await H(t),n=ce(r.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(n)}catch(r){return console.error("Bytez Priority Ranking Error:",r),{priorities:[]}}};let S="auto";const ge=["auto","gemini","groq","openrouter","bytez"],M="aiProvider",an=()=>{chrome.storage.local.get([M],e=>{e[M]&&ge.includes(e[M])&&(S=e[M])})},cn=e=>ge.includes(e)?(S=e,chrome.storage.local.set({[M]:e},()=>{if(chrome.runtime.lastError)return console.error("Failed to save provider preference:",chrome.runtime.lastError),!1}),!0):(console.error(`Invalid provider: ${e}. Must be one of ${ge.join(", ")}`),!1),K=async(e,t,r,n,...s)=>{if(S==="auto")try{const o=await e(...s);return o?.error?(console.warn("Gemini failed, attempting fallback to Groq...",o.error),await t(...s)):o}catch(o){console.warn("Gemini error, attempting fallback to Groq...",o.message||o);try{return await t(...s)}catch(i){return console.error("Both providers failed:",{gemini:o.message||o,groq:i.message||i}),{error:"All AI providers failed. Please check your API keys and try again."}}}if(S==="gemini")try{return await e(...s)}catch(o){return console.error("Gemini error:",o.message||o),{error:"Gemini service failed. Please check your API key."}}if(S==="groq")try{return await t(...s)}catch(o){return console.error("Groq error:",o.message||o),{error:"Groq service failed. Please check your API key."}}if(S==="openrouter")try{return await r(...s)}catch(o){return console.error("OpenRouter error:",o.message||o),{error:"OpenRouter service failed. Please check your API key."}}if(S==="bytez")try{return await n(...s)}catch(o){return console.error("Bytez error:",o.message||o),{error:"Bytez service failed. Please check your API key."}}return{error:`Invalid AI provider: ${S}`}},ln=async(e,t)=>!e||!t?{error:"Issue and HTML context are required."}:await K(ur,Br,Vr,tn,e,t),un=async e=>e?await K(dr,zr,Wr,rn,e):{error:"Image data is required."},dn=async(e,t,r=null)=>!e||!Array.isArray(e)||!t?{error:"Violations array and page context are required."}:await K(fr,Hr,Xr,nn,e,t,r),fn=async e=>!e||!Array.isArray(e)?{error:"Violations array is required."}:await K(pr,Kr,Qr,sn,e),pn=async e=>!e||!Array.isArray(e)?{error:"Violations array is required."}:await K(mr,Jr,Zr,on,e),mn=e=>!e||typeof e!="string"?(console.error("Invalid Gemini API key provided."),!1):(G(e),!0),hn=e=>!e||typeof e!="string"?(console.error("Invalid Groq API key provided."),!1):(re(e),!0),gn=e=>!e||typeof e!="string"?(console.error("Invalid OpenRouter API key provided."),!1):(oe(e),!0),yn=e=>!e||typeof e!="string"?(console.error("Invalid Bytez API key provided."),!1):(ae(e),!0);chrome.runtime.onMessage.addListener((e,t,r)=>{if(!e||typeof e!="object"){r({error:"Invalid request format."});return}const s={analyze_issue:async()=>!e.issue||!e.html?{error:"Issue and HTML are required."}:await ln(e.issue,e.html),generate_alt_text:async()=>e.imageBase64?await un(e.imageBase64):{error:"Image data is required."},analyze_page:async()=>!e.violations||!e.pageContext?{error:"Violations and page context are required."}:await dn(e.violations,e.pageContext,e.keyboardResults),detect_patterns:async()=>e.violations?await fn(e.violations):{error:"Violations are required."},prioritize_issues:async()=>e.violations?await pn(e.violations):{error:"Violations are required."},set_api_key:()=>e.apiKey?{success:mn(e.apiKey)}:{error:"API key is required.",success:!1},set_groq_api_key:()=>e.apiKey?{success:hn(e.apiKey)}:{error:"API key is required.",success:!1},set_openrouter_api_key:()=>e.apiKey?{success:gn(e.apiKey)}:{error:"API key is required.",success:!1},set_bytez_api_key:()=>e.apiKey?{success:yn(e.apiKey)}:{error:"API key is required.",success:!1},capture_screenshot:async()=>{if(!t.tab||!t.tab.id)return{error:"No tab ID available for screenshot."};try{return{imageBase64:await chrome.tabs.captureVisibleTab(t.tab.windowId,{format:"png"})}}catch(o){return console.error("Screenshot capture failed:",o),{error:"Failed to capture screenshot: "+o.message}}},set_ai_provider:()=>e.provider?{success:cn(e.provider)}:{error:"Provider is required.",success:!1}}[e.action];if(!s){r({error:`Unknown action: ${e.action}`});return}return Promise.resolve(s()).then(r).catch(o=>{console.error("Handler error:",o),r({error:o.message||"An error occurred."})}),!0});an();const wn="AccessiSenseDB",I="scan_results",bn=1,Ee=()=>new Promise((e,t)=>{const r=indexedDB.open(wn,bn);r.onupgradeneeded=n=>{const s=n.target.result;s.objectStoreNames.contains(I)||s.createObjectStore(I,{keyPath:"id",autoIncrement:!0})},r.onsuccess=n=>{e(n.target.result)},r.onerror=n=>{t(`IndexedDB error: ${n.target.errorCode}`)}}),Je=async e=>{const t=await Ee();return new Promise((r,n)=>{const i=t.transaction([I],"readwrite").objectStore(I).add(e);i.onsuccess=()=>r(i.result),i.onerror=()=>n(i.error)})},En=async()=>{const e=await Ee();return new Promise((t,r)=>{const o=e.transaction([I],"readonly").objectStore(I).getAll();o.onsuccess=()=>t(o.result),o.onerror=()=>r(o.error)})},An=async()=>{const e=await Ee();return new Promise((t,r)=>{const o=e.transaction([I],"readwrite").objectStore(I).clear();o.onsuccess=()=>t(),o.onerror=()=>r(o.error)})},vn=async(e,t=20)=>{for(let r=0;r<t;r++)try{return await chrome.tabs.sendMessage(e,{action:"ping"}),!0}catch{await new Promise(s=>setTimeout(s,500))}return!1},xn=async e=>{await An();const t=[{name:"Mobile",width:375,height:667},{name:"Tablet",width:768,height:1024},{name:"Desktop",width:1440,height:900}];let r=0;const n=[];for(const s of e){const o={url:s,timestamp:new Date().toISOString(),viewports:[],keyboardResults:null,aiInsights:null,metrics:null};let i=null;try{const a=await chrome.tabs.create({url:s,active:!0});i=a.id;const c=a.windowId;if(await new Promise(l=>{const d=(f,p)=>{f===i&&p.status==="complete"&&(chrome.tabs.onUpdated.removeListener(d),l())};chrome.tabs.onUpdated.addListener(d)}),!await vn(i))throw new Error("Content script failed to initialize");for(const l of t){await chrome.windows.update(c,{width:l.width,height:l.height,state:"normal"}),await new Promise(f=>setTimeout(f,500));let d=null;try{d=await chrome.tabs.sendMessage(i,{action:"run_scan",includeScreenshots:!0})}catch(f){console.warn(`Scan failed for viewport ${l.name}:`,f)}d&&(o.viewports.push({name:l.name,dimensions:`${l.width}x${l.height}`,issues:d.issues||[],environment:d.environment}),l.name==="Desktop"&&(o.metrics=d.metrics))}await chrome.windows.update(c,{width:1440,height:900}),await new Promise(l=>setTimeout(l,500));try{const l=await chrome.tabs.sendMessage(i,{action:"run_keyboard_test"});o.keyboardResults=l?.results}catch{console.warn("Keyboard test failed for page:",s)}try{const l=o.viewports.reduce((f,p)=>[...f,...p.issues],[]),d=await chrome.tabs.sendMessage(i,{action:"run_ai_analysis",issues:l,keyboardResults:o.keyboardResults});o.aiInsights=d?.insights}catch{console.warn("AI analysis failed for page:",s)}await Je(o),r++,i&&await chrome.tabs.remove(i)}catch(a){if(console.error(`Error scanning ${s}:`,a),n.push({url:s,error:a.message}),await Je({url:s,timestamp:new Date().toISOString(),error:a.message,viewports:[]}),i)try{await chrome.tabs.remove(i)}catch{}}}return{scanned:r,errors:n}},Sn=async(e=null)=>{const t=e||await En(),r=new Date().toLocaleString();let n=0,s=0;const o={A:0,AA:0,AAA:0};t.forEach(c=>{const u=new Map;(c.viewports||[]).forEach(l=>{(l.issues||[]).forEach(d=>{u.has(d.id)||(u.set(d.id,d),d.wcagLevel&&(o[d.wcagLevel]=(o[d.wcagLevel]||0)+1))})}),n+=u.size,s+=c.keyboardResults?.totalIssues||0});const i=c=>c==null?"":String(c).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");return`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AccessiSense Enterprise Multi-Page Audit</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    :root {
      --primary: #6366f1;
      --primary-dark: #4f46e5;
      --secondary: #8b5cf6;
      --success: #10b981;
      --warning: #f59e0b;
      --danger: #ef4444;
      --slate-50: #f8fafc;
      --slate-100: #f1f5f9;
      --slate-200: #e2e8f0;
      --slate-400: #94a3b8;
      --slate-600: #475569;
      --slate-800: #1e293b;
      --glass-bg: rgba(255, 255, 255, 0.9);
      --glass-border: rgba(255, 255, 255, 0.2);
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    
    body { 
      font-family: 'Inter', sans-serif;
      line-height: 1.6; 
      color: var(--slate-800); 
      background: #f1f5f9;
      padding: 0;
      margin: 0;
    }
    
    .container {
      max-width: 1400px;
      margin: 2rem auto;
      background: white;
      border-radius: 32px;
      box-shadow: 0 40px 100px -20px rgba(0, 0, 0, 0.1);
      overflow: hidden;
      border: 1px solid var(--slate-200);
    }
    
    .header {
      background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
      color: white;
      padding: 6rem 3rem;
      text-align: center;
      position: relative;
    }

    .header h1 {
      font-size: 4rem;
      font-weight: 900;
      margin-bottom: 1rem;
      letter-spacing: -0.05em;
      background: linear-gradient(to right, #fff, #94a3b8);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    
    .header-meta {
      display: flex;
      justify-content: center;
      gap: 1.5rem;
      flex-wrap: wrap;
      margin-top: 2rem;
    }

    .header-meta span {
      background: rgba(255, 255, 255, 0.1);
      padding: 0.75rem 1.5rem;
      border-radius: 16px;
      font-weight: 600;
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.1);
      font-size: 0.9rem;
    }
    
    .summary-section { padding: 4rem 3rem; }
    
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 2rem;
      margin-bottom: 5rem;
    }
    
    .stat-card {
      background: white;
      padding: 2.5rem;
      border-radius: 28px;
      text-align: center;
      border: 1px solid var(--slate-100);
      box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.05);
      transition: all 0.3s ease;
    }

    .stat-card:hover {
      transform: translateY(-8px);
      border-color: var(--primary);
    }
    
    .stat-card h3 {
      font-size: 3.5rem;
      font-weight: 900;
      color: var(--slate-800);
      margin-bottom: 0.5rem;
    }
    
    .stat-card p {
      color: var(--slate-400);
      font-size: 0.8rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.1em;
    }
    
    .section-title {
      font-size: 2.5rem;
      font-weight: 900;
      color: var(--slate-800);
      margin-bottom: 3rem;
      letter-spacing: -0.04em;
    }
    
    .page-audit-block {
      margin-bottom: 5rem;
      border: 1px solid var(--slate-200);
      border-radius: 32px;
      background: white;
      overflow: hidden;
    }
    
    .page-audit-header {
      background: var(--slate-50);
      padding: 3rem;
      border-bottom: 1px solid var(--slate-200);
    }

    .page-title-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 2rem;
    }

    .page-title-row h2 {
      font-size: 2rem;
      font-weight: 900;
    }

    .metrics-bar {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 1.5rem;
      margin-top: 2rem;
    }

    .metric-item {
      padding: 1rem;
      background: white;
      border-radius: 16px;
      border: 1px solid var(--slate-200);
    }

    .metric-value {
      display: block;
      font-size: 1.25rem;
      font-weight: 800;
      color: var(--primary);
    }

    .metric-label {
      font-size: 0.7rem;
      font-weight: 700;
      color: var(--slate-400);
      text-transform: uppercase;
    }

    .viewport-tabs {
       display: flex;
       gap: 1rem;
       margin-bottom: 2rem;
       padding: 0 3rem;
       margin-top: 2rem;
    }

    .viewport-tab {
      padding: 0.75rem 1.5rem;
      background: var(--slate-100);
      border-radius: 12px;
      font-weight: 700;
      font-size: 0.85rem;
      color: var(--slate-600);
    }
    
    .viewport-tab.active {
      background: var(--primary);
      color: white;
    }

    .tab-content { padding: 0 3rem 3rem 3rem; }

    .issue-card {
      border: 1px solid var(--slate-100);
      border-radius: 24px;
      padding: 2.5rem;
      margin-bottom: 2rem;
      background: white;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);
    }

    .badge {
      display: inline-block;
      padding: 0.5rem 1rem;
      border-radius: 10px;
      font-size: 0.75rem;
      font-weight: 800;
      text-transform: uppercase;
      margin-right: 0.5rem;
    }
    
    .critical { background: #fee2e2; color: #991b1b; }
    .serious { background: #ffedd5; color: #9a3412; }
    .success-badge { background: #dcfce7; color: #166534; }
    
    .occurrence-list {
      margin-top: 1.5rem;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 1.5rem;
    }

    .occurrence-item {
      background: var(--slate-50);
      padding: 1.5rem;
      border-radius: 16px;
      border: 1px solid var(--slate-200);
    }

    .img-evidence {
      width: 100%;
      border-radius: 12px;
      margin-top: 1rem;
      border: 1px solid var(--slate-200);
    }

    .footer {
      padding: 6rem 3rem;
      background: #1e293b;
      color: white;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Audit Intelligence</h1>
      <div class="header-meta">
        <span>📅 ${i(r)}</span>
        <span>🖥️ Multi-Viewport Scan</span>
        <span>📑 ${t.length} Pages Audited</span>
      </div>
    </div>

    <div class="summary-section">
      <div class="section-title">Global Health</div>
      <div class="summary-grid">
        <div class="stat-card">
          <h3>${n}</h3>
          <p>Total Unique Violations</p>
        </div>
        <div class="stat-card">
          <h3>${s}</h3>
          <p>Keyboard Sequence Traps</p>
        </div>
        <div class="stat-card">
           <h3>${o.AA}</h3>
           <p>Level AA Issues</p>
        </div>
        <div class="stat-card">
           <h3>${t.reduce((c,u)=>c+(u.viewports?.length||0),0)}</h3>
           <p>Total Viewports Tested</p>
        </div>
      </div>

      <div class="section-title">Audit Log</div>

      ${t.map((c,u)=>`
        <div class="page-audit-block">
          <div class="page-audit-header">
            <div class="page-title-row">
              <div>
                <h2>${i(new URL(c.url).pathname)||"Root Index"}</h2>
                <p style="color: var(--primary); font-weight: 600;">${i(c.url)}</p>
              </div>
              <div class="badge success-badge">Score: ${i(c.aiInsights?.score||"N/A")}/100</div>
            </div>

            ${c.metrics?`
              <div class="metrics-bar">
                <div class="metric-item">
                  <span class="metric-value">${i(c.metrics.domDepth)}</span>
                  <span class="metric-label">DOM Depth</span>
                </div>
                <div class="metric-item">
                  <span class="metric-value">${Math.round(c.metrics.pageWeight/1024)} KB</span>
                  <span class="metric-label">Page Weight</span>
                </div>
                <div class="metric-item">
                  <span class="metric-value">${Math.round(c.metrics.loadTime)}ms</span>
                  <span class="metric-label">Load Time</span>
                </div>
                <div class="metric-item">
                  <span class="metric-value">${i(c.metrics.interactiveElements)}</span>
                  <span class="metric-label">Interactive El.</span>
                </div>
              </div>
            `:""}
          </div>

          <div class="viewport-tabs">
            ${(c.viewports||[]).map(l=>`
              <div class="viewport-tab active">${i(l.name)} (${l.issues.length})</div>
            `).join("")}
          </div>

          <div class="tab-content">
             ${c.aiInsights?`
                <div style="background: #f5f3ff; padding: 2.5rem; border-radius: 24px; border: 1px solid #ddd6fe; margin-bottom: 3rem;">
                  <h4 style="color: #6d28d9; font-weight: 900; margin-bottom: 1rem;">✨ AI Strategic Insights</h4>
                  <p style="font-weight: 500; font-size: 1.1rem; color: #4c1d95; margin-bottom: 1.5rem;">${i(c.aiInsights.summary)}</p>
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem;">
                    <div>
                      <h5 style="text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.1em; color: #7c3aed; margin-bottom: 1rem;">Priorities</h5>
                      <ul style="padding-left: 1.2rem; color: #5b21b6;">
                         ${(c.aiInsights.priorities||[]).map(l=>`<li>${i(l)}</li>`).join("")}
                      </ul>
                    </div>
                    <div>
                      <h5 style="text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.1em; color: #059669; margin-bottom: 1rem;">Quick Wins</h5>
                      <ul style="padding-left: 1.2rem; color: #065f46;">
                         ${(c.aiInsights.quickWins||[]).map(l=>`<li>${i(l)}</li>`).join("")}
                      </ul>
                    </div>
                  </div>
                </div>
             `:""}

             ${(c.viewports||[]).map(l=>`
                <div style="margin-bottom: 4rem;">
                   <h3 style="margin-bottom: 2rem; display: flex; align-items: center; gap: 1rem;">
                      <span style="background: var(--slate-800); color: white; padding: 0.5rem 1rem; border-radius: 12px; font-size: 0.8rem;">${i(l.name)}</span>
                      Issues Captured
                   </h3>
                   ${l.issues.length===0?'<p style="color: var(--success); font-weight: 700;">No accessibility issues detected for this viewport.</p>':l.issues.map(d=>`
                        <div class="issue-card">
                          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem;">
                             <div>
                               <span class="badge ${i(d.impact)}">${i(d.impact)}</span>
                               <span style="font-weight: 800; color: var(--slate-400); font-size: 0.75rem;">${i(d.id)}</span>
                             </div>
                             <span style="font-size: 0.7rem; background: var(--slate-100); padding: 0.4rem 0.8rem; border-radius: 8px;">WCAG ${i(d.wcagLevel||"AA")}</span>
                          </div>
                          <h4 style="font-size: 1.4rem; font-weight: 900; margin-bottom: 0.5rem;">${i(d.help)}</h4>
                          <p style="color: var(--slate-600); margin-bottom: 1.5rem;">${i(d.description)}</p>
                          
                          <div class="occurrence-list">
                            ${d.nodes.map(f=>`
                               <div class="occurrence-item">
                                  <code style="font-size: 0.75rem; color: var(--danger); display:block; margin-bottom: 0.5rem;">${i(f.target.join(" > "))}</code>
                                  <p style="font-size: 0.85rem; font-weight: 600;">${i(f.failureSummary)}</p>
                                  ${f.screenshot?`<img src="${i(f.screenshot)}" class="img-evidence" alt="Evidence Screenshot" />`:""}
                               </div>
                            `).join("")}
                          </div>
                        </div>
                     `).join("")}
                </div>
             `).join("")}
          </div>
        </div>
      `).join("")}
    </div>

    <div class="footer">
      <h2>AccessiSense Enterprise™</h2>
      <p style="opacity: 0.6; margin-top: 1rem;">© 2024 Audit Intelligence Systems • Generated via Autonomous Agent Engine</p>
    </div>
  </div>
</body>
</html>`};console.log("AccessiSense background script loaded");chrome.runtime.onMessage.addListener((e,t,r)=>{if(e.action==="scan_multiple_pages")return xn(e.urls).then(async n=>{try{const s=await Sn(null),i=new TextEncoder().encode(s);let a="";const c=i.byteLength;for(let d=0;d<c;d++)a+=String.fromCharCode(i[d]);const l=`data:text/html;base64,${btoa(a)}`;chrome.downloads.download({url:l,filename:`accessisense-audit-${Date.now()}.html`,saveAs:!1},d=>{chrome.runtime.lastError?(console.error("Download failed:",chrome.runtime.lastError),r({success:!1,error:chrome.runtime.lastError.message})):r({success:!0,downloadId:d,summary:n})})}catch(s){console.error("Report generation error stack:",s.stack),r({success:!1,error:`${s.name}: ${s.message}`})}}).catch(n=>{console.error("Multi-page scan error:",n),r({success:!1,error:n.message})}),!0;if(e.action==="resize_window"){const{width:n,height:s}=e;return chrome.windows.getCurrent(o=>{chrome.windows.update(o.id,{width:n,height:s,state:"normal"}).then(()=>{r({success:!0})}).catch(i=>{console.error("Resize error:",i),r({success:!1,error:i.message})})}),!0}});
