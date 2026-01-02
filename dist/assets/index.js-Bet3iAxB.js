var we;(function(e){e.STRING="string",e.NUMBER="number",e.INTEGER="integer",e.BOOLEAN="boolean",e.ARRAY="array",e.OBJECT="object"})(we||(we={}));var be;(function(e){e.LANGUAGE_UNSPECIFIED="language_unspecified",e.PYTHON="python"})(be||(be={}));var Ee;(function(e){e.OUTCOME_UNSPECIFIED="outcome_unspecified",e.OUTCOME_OK="outcome_ok",e.OUTCOME_FAILED="outcome_failed",e.OUTCOME_DEADLINE_EXCEEDED="outcome_deadline_exceeded"})(Ee||(Ee={}));const Ae=["user","model","function","system"];var ve;(function(e){e.HARM_CATEGORY_UNSPECIFIED="HARM_CATEGORY_UNSPECIFIED",e.HARM_CATEGORY_HATE_SPEECH="HARM_CATEGORY_HATE_SPEECH",e.HARM_CATEGORY_SEXUALLY_EXPLICIT="HARM_CATEGORY_SEXUALLY_EXPLICIT",e.HARM_CATEGORY_HARASSMENT="HARM_CATEGORY_HARASSMENT",e.HARM_CATEGORY_DANGEROUS_CONTENT="HARM_CATEGORY_DANGEROUS_CONTENT",e.HARM_CATEGORY_CIVIC_INTEGRITY="HARM_CATEGORY_CIVIC_INTEGRITY"})(ve||(ve={}));var xe;(function(e){e.HARM_BLOCK_THRESHOLD_UNSPECIFIED="HARM_BLOCK_THRESHOLD_UNSPECIFIED",e.BLOCK_LOW_AND_ABOVE="BLOCK_LOW_AND_ABOVE",e.BLOCK_MEDIUM_AND_ABOVE="BLOCK_MEDIUM_AND_ABOVE",e.BLOCK_ONLY_HIGH="BLOCK_ONLY_HIGH",e.BLOCK_NONE="BLOCK_NONE"})(xe||(xe={}));var Se;(function(e){e.HARM_PROBABILITY_UNSPECIFIED="HARM_PROBABILITY_UNSPECIFIED",e.NEGLIGIBLE="NEGLIGIBLE",e.LOW="LOW",e.MEDIUM="MEDIUM",e.HIGH="HIGH"})(Se||(Se={}));var Re;(function(e){e.BLOCKED_REASON_UNSPECIFIED="BLOCKED_REASON_UNSPECIFIED",e.SAFETY="SAFETY",e.OTHER="OTHER"})(Re||(Re={}));var M;(function(e){e.FINISH_REASON_UNSPECIFIED="FINISH_REASON_UNSPECIFIED",e.STOP="STOP",e.MAX_TOKENS="MAX_TOKENS",e.SAFETY="SAFETY",e.RECITATION="RECITATION",e.LANGUAGE="LANGUAGE",e.BLOCKLIST="BLOCKLIST",e.PROHIBITED_CONTENT="PROHIBITED_CONTENT",e.SPII="SPII",e.MALFORMED_FUNCTION_CALL="MALFORMED_FUNCTION_CALL",e.OTHER="OTHER"})(M||(M={}));var Ie;(function(e){e.TASK_TYPE_UNSPECIFIED="TASK_TYPE_UNSPECIFIED",e.RETRIEVAL_QUERY="RETRIEVAL_QUERY",e.RETRIEVAL_DOCUMENT="RETRIEVAL_DOCUMENT",e.SEMANTIC_SIMILARITY="SEMANTIC_SIMILARITY",e.CLASSIFICATION="CLASSIFICATION",e.CLUSTERING="CLUSTERING"})(Ie||(Ie={}));var Oe;(function(e){e.MODE_UNSPECIFIED="MODE_UNSPECIFIED",e.AUTO="AUTO",e.ANY="ANY",e.NONE="NONE"})(Oe||(Oe={}));var _e;(function(e){e.MODE_UNSPECIFIED="MODE_UNSPECIFIED",e.MODE_DYNAMIC="MODE_DYNAMIC"})(_e||(_e={}));class g extends Error{constructor(t){super(`[GoogleGenerativeAI Error]: ${t}`)}}class T extends g{constructor(t,r){super(t),this.response=r}}class Be extends g{constructor(t,r,n,s){super(t),this.status=r,this.statusText=n,this.errorDetails=s}}class R extends g{}class He extends g{}const Ct="https://generativelanguage.googleapis.com",Tt="v1beta",$t="0.24.1",Nt="genai-js";var I;(function(e){e.GENERATE_CONTENT="generateContent",e.STREAM_GENERATE_CONTENT="streamGenerateContent",e.COUNT_TOKENS="countTokens",e.EMBED_CONTENT="embedContent",e.BATCH_EMBED_CONTENTS="batchEmbedContents"})(I||(I={}));class kt{constructor(t,r,n,s,o){this.model=t,this.task=r,this.apiKey=n,this.stream=s,this.requestOptions=o}toString(){var t,r;const n=((t=this.requestOptions)===null||t===void 0?void 0:t.apiVersion)||Tt;let o=`${((r=this.requestOptions)===null||r===void 0?void 0:r.baseUrl)||Ct}/${n}/${this.model}:${this.task}`;return this.stream&&(o+="?alt=sse"),o}}function Pt(e){const t=[];return e?.apiClient&&t.push(e.apiClient),t.push(`${Nt}/${$t}`),t.join(" ")}async function Mt(e){var t;const r=new Headers;r.append("Content-Type","application/json"),r.append("x-goog-api-client",Pt(e.requestOptions)),r.append("x-goog-api-key",e.apiKey);let n=(t=e.requestOptions)===null||t===void 0?void 0:t.customHeaders;if(n){if(!(n instanceof Headers))try{n=new Headers(n)}catch(s){throw new R(`unable to convert customHeaders value ${JSON.stringify(n)} to Headers: ${s.message}`)}for(const[s,o]of n.entries()){if(s==="x-goog-api-key")throw new R(`Cannot set reserved header name ${s}`);if(s==="x-goog-api-client")throw new R(`Header name ${s} can only be set using the apiClient field`);r.append(s,o)}}return r}async function Lt(e,t,r,n,s,o){const i=new kt(e,t,r,n,o);return{url:i.toString(),fetchOptions:Object.assign(Object.assign({},Ft(o)),{method:"POST",headers:await Mt(i),body:s})}}async function U(e,t,r,n,s,o={},i=fetch){const{url:a,fetchOptions:c}=await Lt(e,t,r,n,s,o);return jt(a,c,i)}async function jt(e,t,r=fetch){let n;try{n=await r(e,t)}catch(s){Dt(s,e)}return n.ok||await Ut(n,e),n}function Dt(e,t){let r=e;throw r.name==="AbortError"?(r=new He(`Request aborted when fetching ${t.toString()}: ${e.message}`),r.stack=e.stack):e instanceof Be||e instanceof R||(r=new g(`Error fetching from ${t.toString()}: ${e.message}`),r.stack=e.stack),r}async function Ut(e,t){let r="",n;try{const s=await e.json();r=s.error.message,s.error.details&&(r+=` ${JSON.stringify(s.error.details)}`,n=s.error.details)}catch{}throw new Be(`Error fetching from ${t.toString()}: [${e.status} ${e.statusText}] ${r}`,e.status,e.statusText,n)}function Ft(e){const t={};if(e?.signal!==void 0||e?.timeout>=0){const r=new AbortController;e?.timeout>=0&&setTimeout(()=>r.abort(),e.timeout),e?.signal&&e.signal.addEventListener("abort",()=>{r.abort()}),t.signal=r.signal}return t}function me(e){return e.text=()=>{if(e.candidates&&e.candidates.length>0){if(e.candidates.length>1&&console.warn(`This response had ${e.candidates.length} candidates. Returning text from the first candidate only. Access response.candidates directly to use the other candidates.`),J(e.candidates[0]))throw new T(`${x(e)}`,e);return Gt(e)}else if(e.promptFeedback)throw new T(`Text not available. ${x(e)}`,e);return""},e.functionCall=()=>{if(e.candidates&&e.candidates.length>0){if(e.candidates.length>1&&console.warn(`This response had ${e.candidates.length} candidates. Returning function calls from the first candidate only. Access response.candidates directly to use the other candidates.`),J(e.candidates[0]))throw new T(`${x(e)}`,e);return console.warn("response.functionCall() is deprecated. Use response.functionCalls() instead."),Ce(e)[0]}else if(e.promptFeedback)throw new T(`Function call not available. ${x(e)}`,e)},e.functionCalls=()=>{if(e.candidates&&e.candidates.length>0){if(e.candidates.length>1&&console.warn(`This response had ${e.candidates.length} candidates. Returning function calls from the first candidate only. Access response.candidates directly to use the other candidates.`),J(e.candidates[0]))throw new T(`${x(e)}`,e);return Ce(e)}else if(e.promptFeedback)throw new T(`Function call not available. ${x(e)}`,e)},e}function Gt(e){var t,r,n,s;const o=[];if(!((r=(t=e.candidates)===null||t===void 0?void 0:t[0].content)===null||r===void 0)&&r.parts)for(const i of(s=(n=e.candidates)===null||n===void 0?void 0:n[0].content)===null||s===void 0?void 0:s.parts)i.text&&o.push(i.text),i.executableCode&&o.push("\n```"+i.executableCode.language+`
`+i.executableCode.code+"\n```\n"),i.codeExecutionResult&&o.push("\n```\n"+i.codeExecutionResult.output+"\n```\n");return o.length>0?o.join(""):""}function Ce(e){var t,r,n,s;const o=[];if(!((r=(t=e.candidates)===null||t===void 0?void 0:t[0].content)===null||r===void 0)&&r.parts)for(const i of(s=(n=e.candidates)===null||n===void 0?void 0:n[0].content)===null||s===void 0?void 0:s.parts)i.functionCall&&o.push(i.functionCall);if(o.length>0)return o}const qt=[M.RECITATION,M.SAFETY,M.LANGUAGE];function J(e){return!!e.finishReason&&qt.includes(e.finishReason)}function x(e){var t,r,n;let s="";if((!e.candidates||e.candidates.length===0)&&e.promptFeedback)s+="Response was blocked",!((t=e.promptFeedback)===null||t===void 0)&&t.blockReason&&(s+=` due to ${e.promptFeedback.blockReason}`),!((r=e.promptFeedback)===null||r===void 0)&&r.blockReasonMessage&&(s+=`: ${e.promptFeedback.blockReasonMessage}`);else if(!((n=e.candidates)===null||n===void 0)&&n[0]){const o=e.candidates[0];J(o)&&(s+=`Candidate was blocked due to ${o.finishReason}`,o.finishMessage&&(s+=`: ${o.finishMessage}`))}return s}function j(e){return this instanceof j?(this.v=e,this):new j(e)}function zt(e,t,r){if(!Symbol.asyncIterator)throw new TypeError("Symbol.asyncIterator is not defined.");var n=r.apply(e,t||[]),s,o=[];return s={},i("next"),i("throw"),i("return"),s[Symbol.asyncIterator]=function(){return this},s;function i(p){n[p]&&(s[p]=function(f){return new Promise(function(m,v){o.push([p,f,m,v])>1||a(p,f)})})}function a(p,f){try{c(n[p](f))}catch(m){d(o[0][3],m)}}function c(p){p.value instanceof j?Promise.resolve(p.value.v).then(l,u):d(o[0][2],p)}function l(p){a("next",p)}function u(p){a("throw",p)}function d(p,f){p(f),o.shift(),o.length&&a(o[0][0],o[0][1])}}const Te=/^data\: (.*)(?:\n\n|\r\r|\r\n\r\n)/;function Bt(e){const t=e.body.pipeThrough(new TextDecoderStream("utf8",{fatal:!0})),r=Jt(t),[n,s]=r.tee();return{stream:Kt(n),response:Ht(s)}}async function Ht(e){const t=[],r=e.getReader();for(;;){const{done:n,value:s}=await r.read();if(n)return me(Yt(t));t.push(s)}}function Kt(e){return zt(this,arguments,function*(){const r=e.getReader();for(;;){const{value:n,done:s}=yield j(r.read());if(s)break;yield yield j(me(n))}})}function Jt(e){const t=e.getReader();return new ReadableStream({start(n){let s="";return o();function o(){return t.read().then(({value:i,done:a})=>{if(a){if(s.trim()){n.error(new g("Failed to parse stream"));return}n.close();return}s+=i;let c=s.match(Te),l;for(;c;){try{l=JSON.parse(c[1])}catch{n.error(new g(`Error parsing JSON response: "${c[1]}"`));return}n.enqueue(l),s=s.substring(c[0].length),c=s.match(Te)}return o()}).catch(i=>{let a=i;throw a.stack=i.stack,a.name==="AbortError"?a=new He("Request aborted when reading from the stream"):a=new g("Error reading from the stream"),a})}}})}function Yt(e){const t=e[e.length-1],r={promptFeedback:t?.promptFeedback};for(const n of e){if(n.candidates){let s=0;for(const o of n.candidates)if(r.candidates||(r.candidates=[]),r.candidates[s]||(r.candidates[s]={index:s}),r.candidates[s].citationMetadata=o.citationMetadata,r.candidates[s].groundingMetadata=o.groundingMetadata,r.candidates[s].finishReason=o.finishReason,r.candidates[s].finishMessage=o.finishMessage,r.candidates[s].safetyRatings=o.safetyRatings,o.content&&o.content.parts){r.candidates[s].content||(r.candidates[s].content={role:o.content.role||"user",parts:[]});const i={};for(const a of o.content.parts)a.text&&(i.text=a.text),a.functionCall&&(i.functionCall=a.functionCall),a.executableCode&&(i.executableCode=a.executableCode),a.codeExecutionResult&&(i.codeExecutionResult=a.codeExecutionResult),Object.keys(i).length===0&&(i.text=""),r.candidates[s].content.parts.push(i)}s++}n.usageMetadata&&(r.usageMetadata=n.usageMetadata)}return r}async function Ke(e,t,r,n){const s=await U(t,I.STREAM_GENERATE_CONTENT,e,!0,JSON.stringify(r),n);return Bt(s)}async function Je(e,t,r,n){const o=await(await U(t,I.GENERATE_CONTENT,e,!1,JSON.stringify(r),n)).json();return{response:me(o)}}function Ye(e){if(e!=null){if(typeof e=="string")return{role:"system",parts:[{text:e}]};if(e.text)return{role:"system",parts:[e]};if(e.parts)return e.role?e:{role:"system",parts:e.parts}}}function D(e){let t=[];if(typeof e=="string")t=[{text:e}];else for(const r of e)typeof r=="string"?t.push({text:r}):t.push(r);return Vt(t)}function Vt(e){const t={role:"user",parts:[]},r={role:"function",parts:[]};let n=!1,s=!1;for(const o of e)"functionResponse"in o?(r.parts.push(o),s=!0):(t.parts.push(o),n=!0);if(n&&s)throw new g("Within a single message, FunctionResponse cannot be mixed with other type of part in the request for sending chat message.");if(!n&&!s)throw new g("No content is provided for sending chat message.");return n?t:r}function Wt(e,t){var r;let n={model:t?.model,generationConfig:t?.generationConfig,safetySettings:t?.safetySettings,tools:t?.tools,toolConfig:t?.toolConfig,systemInstruction:t?.systemInstruction,cachedContent:(r=t?.cachedContent)===null||r===void 0?void 0:r.name,contents:[]};const s=e.generateContentRequest!=null;if(e.contents){if(s)throw new R("CountTokensRequest must have one of contents or generateContentRequest, not both.");n.contents=e.contents}else if(s)n=Object.assign(Object.assign({},n),e.generateContentRequest);else{const o=D(e);n.contents=[o]}return{generateContentRequest:n}}function $e(e){let t;return e.contents?t=e:t={contents:[D(e)]},e.systemInstruction&&(t.systemInstruction=Ye(e.systemInstruction)),t}function Xt(e){return typeof e=="string"||Array.isArray(e)?{content:D(e)}:e}const Ne=["text","inlineData","functionCall","functionResponse","executableCode","codeExecutionResult"],Qt={user:["text","inlineData"],function:["functionResponse"],model:["text","functionCall","executableCode","codeExecutionResult"],system:["text"]};function Zt(e){let t=!1;for(const r of e){const{role:n,parts:s}=r;if(!t&&n!=="user")throw new g(`First content should be with role 'user', got ${n}`);if(!Ae.includes(n))throw new g(`Each item should include role field. Got ${n} but valid roles are: ${JSON.stringify(Ae)}`);if(!Array.isArray(s))throw new g("Content should have 'parts' property with an array of Parts");if(s.length===0)throw new g("Each Content should have at least one part");const o={text:0,inlineData:0,functionCall:0,functionResponse:0,fileData:0,executableCode:0,codeExecutionResult:0};for(const a of s)for(const c of Ne)c in a&&(o[c]+=1);const i=Qt[n];for(const a of Ne)if(!i.includes(a)&&o[a]>0)throw new g(`Content with role '${n}' can't contain '${a}' part`);t=!0}}function ke(e){var t;if(e.candidates===void 0||e.candidates.length===0)return!1;const r=(t=e.candidates[0])===null||t===void 0?void 0:t.content;if(r===void 0||r.parts===void 0||r.parts.length===0)return!1;for(const n of r.parts)if(n===void 0||Object.keys(n).length===0||n.text!==void 0&&n.text==="")return!1;return!0}const Pe="SILENT_ERROR";class er{constructor(t,r,n,s={}){this.model=r,this.params=n,this._requestOptions=s,this._history=[],this._sendPromise=Promise.resolve(),this._apiKey=t,n?.history&&(Zt(n.history),this._history=n.history)}async getHistory(){return await this._sendPromise,this._history}async sendMessage(t,r={}){var n,s,o,i,a,c;await this._sendPromise;const l=D(t),u={safetySettings:(n=this.params)===null||n===void 0?void 0:n.safetySettings,generationConfig:(s=this.params)===null||s===void 0?void 0:s.generationConfig,tools:(o=this.params)===null||o===void 0?void 0:o.tools,toolConfig:(i=this.params)===null||i===void 0?void 0:i.toolConfig,systemInstruction:(a=this.params)===null||a===void 0?void 0:a.systemInstruction,cachedContent:(c=this.params)===null||c===void 0?void 0:c.cachedContent,contents:[...this._history,l]},d=Object.assign(Object.assign({},this._requestOptions),r);let p;return this._sendPromise=this._sendPromise.then(()=>Je(this._apiKey,this.model,u,d)).then(f=>{var m;if(ke(f.response)){this._history.push(l);const v=Object.assign({parts:[],role:"model"},(m=f.response.candidates)===null||m===void 0?void 0:m[0].content);this._history.push(v)}else{const v=x(f.response);v&&console.warn(`sendMessage() was unsuccessful. ${v}. Inspect response object for details.`)}p=f}).catch(f=>{throw this._sendPromise=Promise.resolve(),f}),await this._sendPromise,p}async sendMessageStream(t,r={}){var n,s,o,i,a,c;await this._sendPromise;const l=D(t),u={safetySettings:(n=this.params)===null||n===void 0?void 0:n.safetySettings,generationConfig:(s=this.params)===null||s===void 0?void 0:s.generationConfig,tools:(o=this.params)===null||o===void 0?void 0:o.tools,toolConfig:(i=this.params)===null||i===void 0?void 0:i.toolConfig,systemInstruction:(a=this.params)===null||a===void 0?void 0:a.systemInstruction,cachedContent:(c=this.params)===null||c===void 0?void 0:c.cachedContent,contents:[...this._history,l]},d=Object.assign(Object.assign({},this._requestOptions),r),p=Ke(this._apiKey,this.model,u,d);return this._sendPromise=this._sendPromise.then(()=>p).catch(f=>{throw new Error(Pe)}).then(f=>f.response).then(f=>{if(ke(f)){this._history.push(l);const m=Object.assign({},f.candidates[0].content);m.role||(m.role="model"),this._history.push(m)}else{const m=x(f);m&&console.warn(`sendMessageStream() was unsuccessful. ${m}. Inspect response object for details.`)}}).catch(f=>{f.message!==Pe&&console.error(f)}),p}}async function tr(e,t,r,n){return(await U(t,I.COUNT_TOKENS,e,!1,JSON.stringify(r),n)).json()}async function rr(e,t,r,n){return(await U(t,I.EMBED_CONTENT,e,!1,JSON.stringify(r),n)).json()}async function nr(e,t,r,n){const s=r.requests.map(i=>Object.assign(Object.assign({},i),{model:t}));return(await U(t,I.BATCH_EMBED_CONTENTS,e,!1,JSON.stringify({requests:s}),n)).json()}class Me{constructor(t,r,n={}){this.apiKey=t,this._requestOptions=n,r.model.includes("/")?this.model=r.model:this.model=`models/${r.model}`,this.generationConfig=r.generationConfig||{},this.safetySettings=r.safetySettings||[],this.tools=r.tools,this.toolConfig=r.toolConfig,this.systemInstruction=Ye(r.systemInstruction),this.cachedContent=r.cachedContent}async generateContent(t,r={}){var n;const s=$e(t),o=Object.assign(Object.assign({},this._requestOptions),r);return Je(this.apiKey,this.model,Object.assign({generationConfig:this.generationConfig,safetySettings:this.safetySettings,tools:this.tools,toolConfig:this.toolConfig,systemInstruction:this.systemInstruction,cachedContent:(n=this.cachedContent)===null||n===void 0?void 0:n.name},s),o)}async generateContentStream(t,r={}){var n;const s=$e(t),o=Object.assign(Object.assign({},this._requestOptions),r);return Ke(this.apiKey,this.model,Object.assign({generationConfig:this.generationConfig,safetySettings:this.safetySettings,tools:this.tools,toolConfig:this.toolConfig,systemInstruction:this.systemInstruction,cachedContent:(n=this.cachedContent)===null||n===void 0?void 0:n.name},s),o)}startChat(t){var r;return new er(this.apiKey,this.model,Object.assign({generationConfig:this.generationConfig,safetySettings:this.safetySettings,tools:this.tools,toolConfig:this.toolConfig,systemInstruction:this.systemInstruction,cachedContent:(r=this.cachedContent)===null||r===void 0?void 0:r.name},t),this._requestOptions)}async countTokens(t,r={}){const n=Wt(t,{model:this.model,generationConfig:this.generationConfig,safetySettings:this.safetySettings,tools:this.tools,toolConfig:this.toolConfig,systemInstruction:this.systemInstruction,cachedContent:this.cachedContent}),s=Object.assign(Object.assign({},this._requestOptions),r);return tr(this.apiKey,this.model,n,s)}async embedContent(t,r={}){const n=Xt(t),s=Object.assign(Object.assign({},this._requestOptions),r);return rr(this.apiKey,this.model,n,s)}async batchEmbedContents(t,r={}){const n=Object.assign(Object.assign({},this._requestOptions),r);return nr(this.apiKey,this.model,t,n)}}class sr{constructor(t){this.apiKey=t}getGenerativeModel(t,r){if(!t.model)throw new g("Must provide a model name. Example: genai.getGenerativeModel({ model: 'my-model-name' })");return new Me(this.apiKey,t,r)}getGenerativeModelFromCachedContent(t,r,n){if(!t.name)throw new R("Cached content must contain a `name` field.");if(!t.model)throw new R("Cached content must contain a `model` field.");const s=["model","systemInstruction"];for(const i of s)if(r?.[i]&&t[i]&&r?.[i]!==t[i]){if(i==="model"){const a=r.model.startsWith("models/")?r.model.replace("models/",""):r.model,c=t.model.startsWith("models/")?t.model.replace("models/",""):t.model;if(a===c)continue}throw new R(`Different value for "${i}" specified in modelParams (${r[i]}) and cachedContent (${t[i]})`)}const o=Object.assign(Object.assign({},r),{model:t.model,tools:t.tools,toolConfig:t.toolConfig,systemInstruction:t.systemInstruction,cachedContent:t});return new Me(this.apiKey,o,n)}}let E=null;const F=e=>{E=new sr(e),chrome.storage.local.set({geminiApiKey:e})},or=e=>new Promise(t=>setTimeout(t,e)),W=async(e,t=null)=>{let n=0;for(;n<3;)try{return(await E.getGenerativeModel({model:"gemini-1.5-flash"}).generateContent(e)).response}catch(s){if(s.status===429||s.message?.includes("429")){console.warn(`Gemini rate limited (Attempt ${n+1}/3). Retrying...`),await or(1e3*Math.pow(2,n)),n++;continue}if(s.status===404||s.message?.includes("404")||n===2){console.warn("Gemini primary model unavailable, trying experimental fallback...");try{return(await E.getGenerativeModel({model:"gemini-2.0-flash-exp"}).generateContent(e)).response}catch(o){throw console.error("Gemini fallback model also failed:",o),o}}throw s}};chrome.storage.local.get(["geminiApiKey"],e=>{e.geminiApiKey&&F(e.geminiApiKey)});const ir=async(e,t)=>{if(!E){const n=await chrome.storage.local.get(["geminiApiKey"]);if(n.geminiApiKey)F(n.geminiApiKey);else return{error:"AI not initialized. Please provide API Key in the extension settings."}}const r=`You are an expert accessibility developer.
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

IMPORTANT: 'remediation.type' is REQUIRED if remediation is provided.`;try{const n=await W(r);if(!n)throw new Error("No response from AI");const s=n.text();try{const o=s.replace(/```json/g,"").replace(/```/g,"").trim(),i=JSON.parse(o);return i.remediation&&!["setAttribute","removeAttribute","setText","replaceElement"].includes(i.remediation.type)&&(console.warn("Invalid remediation type from AI:",i.remediation.type),i.remediation=null),i}catch(o){return console.warn("JSON Parse Error:",o),{explanation:s,fix:"",remediation:null}}}catch(n){return console.error("AI Error:",n),n.message?.includes("429")?{error:"Gemini API quota exceeded. Please check your billing or try again later."}:{error:"Failed to generate fix. Please check your API Key."}}},ar=async e=>{if(!E){const n=await chrome.storage.local.get(["geminiApiKey"]);if(n.geminiApiKey)F(n.geminiApiKey);else return{error:"AI not initialized."}}const t=e.split(",")[1]||e,r=`Describe this image for a screen reader user (alt text). 
Be concise, descriptive, and focus on the essential information. 
Provide 3 distinct options.
Format as JSON: { "options": ["Option 1", "Option 2", "Option 3"] }`;try{const i=(await E.getGenerativeModel({model:"gemini-1.5-flash"}).generateContent([r,{inlineData:{data:t,mimeType:"image/jpeg"}}])).response.text();try{const a=i.replace(/```json/g,"").replace(/```/g,"").trim();return JSON.parse(a)}catch{return{options:[i]}}}catch(n){return console.error("AI Vision Error:",n),{error:"Failed to generate alt text."}}},cr=async(e,t,r=null)=>{if(!E){const o=await chrome.storage.local.get(["geminiApiKey"]);if(o.geminiApiKey)F(o.geminiApiKey);else return{error:"AI not initialized."}}let n="";r&&(n=`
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
}`;try{const o=await W(s);if(!o)throw new Error("No response from AI");const a=o.text().replace(/```json/g,"").replace(/```/g,"").trim();return JSON.parse(a)}catch(o){return console.error("AI Analysis Error:",o),{error:"Failed to analyze page. AI quota may be exceeded."}}},lr=async e=>{if(!E||e.length===0)return{patterns:[]};const t=e.map(n=>({id:n.id,impact:n.impact,count:n.nodes.length})),r=`Analyze these accessibility issues and identify patterns:
${JSON.stringify(t,null,2)}

Identify:
1. Repeated issues that suggest systematic problems
2. Related issues that share root causes
3. Template or component-level problems

Format as JSON: {
  "patterns": [
    {"type": "pattern name", "issues": ["id1", "id2"], "suggestion": "how to fix systematically"}
  ]
}`;try{const n=await W(r);if(!n)throw new Error("No response from AI");const o=n.text().replace(/```json/g,"").replace(/```/g,"").trim();return JSON.parse(o)}catch(n){return console.error("Pattern Detection Error:",n),{patterns:[]}}},ur=async e=>{if(!E||e.length===0)return{priorities:[]};const t=`Rank these accessibility issues by priority for fixing:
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
}`;try{const r=await W(t);if(!r)throw new Error("No response from AI");const s=r.text().replace(/```json/g,"").replace(/```/g,"").trim();return JSON.parse(s)}catch(r){return console.error("Priority Ranking Error:",r),{priorities:[]}}},$="0.37.0";let Le=!1,L,Ve,We,ue,Xe,Qe,Ze,et,tt;function dr(e,t={auto:!1}){if(Le)throw new Error(`you must \`import 'groq-sdk/shims/${e.kind}'\` before importing anything else from groq-sdk`);if(L)throw new Error(`can't \`import 'groq-sdk/shims/${e.kind}'\` after \`import 'groq-sdk/shims/${L}'\``);Le=t.auto,L=e.kind,Ve=e.fetch,We=e.FormData,ue=e.File,Xe=e.ReadableStream,Qe=e.getMultipartRequestOptions,Ze=e.getDefaultAgent,et=e.fileFromPath,tt=e.isFsReadStream}class pr{constructor(t){this.body=t}get[Symbol.toStringTag](){return"MultipartBody"}}function fr({manuallyImported:e}={}){const t=e?"You may need to use polyfills":"Add one of these imports before your first `import … from 'groq-sdk'`:\n- `import 'groq-sdk/shims/node'` (if you're running on Node)\n- `import 'groq-sdk/shims/web'` (otherwise)\n";let r,n,s,o;try{r=fetch,n=Request,s=Response,o=Headers}catch(i){throw new Error(`this environment is missing the following Web Fetch API type: ${i.message}. ${t}`)}return{kind:"web",fetch:r,Request:n,Response:s,Headers:o,FormData:typeof FormData<"u"?FormData:class{constructor(){throw new Error(`file uploads aren't supported in this environment yet as 'FormData' is undefined. ${t}`)}},Blob:typeof Blob<"u"?Blob:class{constructor(){throw new Error(`file uploads aren't supported in this environment yet as 'Blob' is undefined. ${t}`)}},File:typeof File<"u"?File:class{constructor(){throw new Error(`file uploads aren't supported in this environment yet as 'File' is undefined. ${t}`)}},ReadableStream:typeof ReadableStream<"u"?ReadableStream:class{constructor(){throw new Error(`streaming isn't supported in this environment yet as 'ReadableStream' is undefined. ${t}`)}},getMultipartRequestOptions:async(i,a)=>({...a,body:new pr(i)}),getDefaultAgent:i=>{},fileFromPath:()=>{throw new Error("The `fileFromPath` function is only supported in Node. See the README for more details: https://www.github.com/groq/groq-typescript#file-uploads")},isFsReadStream:i=>!1}}const rt=()=>{L||dr(fr(),{auto:!0})};rt();class w extends Error{}class y extends w{constructor(t,r,n,s){super(`${y.makeMessage(t,r,n)}`),this.status=t,this.headers=s,this.error=r}static makeMessage(t,r,n){const s=r?.message?typeof r.message=="string"?r.message:JSON.stringify(r.message):r?JSON.stringify(r):n;return t&&s?`${t} ${s}`:t?`${t} status code (no body)`:s||"(no status code or body)"}static generate(t,r,n,s){if(!t||!s)return new X({message:n,cause:fe(r)});const o=r;return t===400?new st(t,o,n,s):t===401?new ot(t,o,n,s):t===403?new it(t,o,n,s):t===404?new at(t,o,n,s):t===409?new ct(t,o,n,s):t===422?new lt(t,o,n,s):t===429?new ut(t,o,n,s):t>=500?new dt(t,o,n,s):new y(t,o,n,s)}}class de extends y{constructor({message:t}={}){super(void 0,void 0,t||"Request was aborted.",void 0)}}class X extends y{constructor({message:t,cause:r}){super(void 0,void 0,t||"Connection error.",void 0),r&&(this.cause=r)}}class nt extends X{constructor({message:t}={}){super({message:t??"Request timed out."})}}class st extends y{}class ot extends y{}class it extends y{}class at extends y{}class ct extends y{}class lt extends y{}class ut extends y{}class dt extends y{}class N{constructor(t,r){this.iterator=t,this.controller=r}static fromSSEResponse(t,r){let n=!1;const s=new hr;async function*o(){if(!t.body)throw r.abort(),new w("Attempted to iterate over a response with no body");const a=new O,c=je(t.body);for await(const l of c)for(const u of a.decode(l)){const d=s.decode(u);d&&(yield d)}for(const l of a.flush()){const u=s.decode(l);u&&(yield u)}}async function*i(){if(n)throw new Error("Cannot iterate over a consumed stream, use `.tee()` to split the stream.");n=!0;let a=!1;try{for await(const c of o())if(!a){if(c.data.startsWith("[DONE]")){a=!0;continue}if(c.event===null||c.event==="error"){let l;try{l=JSON.parse(c.data)}catch(u){throw console.error("Could not parse message into JSON:",c.data),console.error("From chunk:",c.raw),u}if(l&&l.error)throw new y(l.error.status_code,l.error,l.error.message,void 0);yield l}}a=!0}catch(c){if(c instanceof Error&&c.name==="AbortError")return;throw c}finally{a||r.abort()}}return new N(i,r)}static fromReadableStream(t,r){let n=!1;async function*s(){const i=new O,a=je(t);for await(const c of a)for(const l of i.decode(c))yield l;for(const c of i.flush())yield c}async function*o(){if(n)throw new Error("Cannot iterate over a consumed stream, use `.tee()` to split the stream.");n=!0;let i=!1;try{for await(const a of s())i||a&&(yield JSON.parse(a));i=!0}catch(a){if(a instanceof Error&&a.name==="AbortError")return;throw a}finally{i||r.abort()}}return new N(o,r)}[Symbol.asyncIterator](){return this.iterator()}tee(){const t=[],r=[],n=this.iterator(),s=o=>({next:()=>{if(o.length===0){const i=n.next();t.push(i),r.push(i)}return o.shift()}});return[new N(()=>s(t),this.controller),new N(()=>s(r),this.controller)]}toReadableStream(){const t=this;let r;const n=new TextEncoder;return new Xe({async start(){r=t[Symbol.asyncIterator]()},async pull(s){try{const{value:o,done:i}=await r.next();if(i)return s.close();const a=n.encode(JSON.stringify(o)+`
`);s.enqueue(a)}catch(o){s.error(o)}},async cancel(){await r.return?.()}})}}class hr{constructor(){this.event=null,this.data=[],this.chunks=[]}decode(t){if(t.endsWith("\r")&&(t=t.substring(0,t.length-1)),!t){if(!this.event&&!this.data.length)return null;const o={event:this.event,data:this.data.join(`
`),raw:this.chunks};return this.event=null,this.data=[],this.chunks=[],o}if(this.chunks.push(t),t.startsWith(":"))return null;let[r,n,s]=mr(t,":");return s.startsWith(" ")&&(s=s.substring(1)),r==="event"?this.event=s:r==="data"&&this.data.push(s),null}}class O{constructor(){this.buffer=[],this.trailingCR=!1}decode(t){let r=this.decodeText(t);if(this.trailingCR&&(r="\r"+r,this.trailingCR=!1),r.endsWith("\r")&&(this.trailingCR=!0,r=r.slice(0,-1)),!r)return[];const n=O.NEWLINE_CHARS.has(r[r.length-1]||"");let s=r.split(O.NEWLINE_REGEXP);return s.length===1&&!n?(this.buffer.push(s[0]),[]):(this.buffer.length>0&&(s=[this.buffer.join("")+s[0],...s.slice(1)],this.buffer=[]),n||(this.buffer=[s.pop()||""]),s)}decodeText(t){if(t==null)return"";if(typeof t=="string")return t;if(typeof Buffer<"u"){if(t instanceof Buffer)return t.toString();if(t instanceof Uint8Array)return Buffer.from(t).toString();throw new w(`Unexpected: received non-Uint8Array (${t.constructor.name}) stream chunk in an environment with a global "Buffer" defined, which this library assumes to be Node. Please report this error.`)}if(typeof TextDecoder<"u"){if(t instanceof Uint8Array||t instanceof ArrayBuffer)return this.textDecoder??(this.textDecoder=new TextDecoder("utf8")),this.textDecoder.decode(t);throw new w(`Unexpected: received non-Uint8Array/ArrayBuffer (${t.constructor.name}) in a web platform. Please report this error.`)}throw new w("Unexpected: neither Buffer nor TextDecoder are available as globals. Please report this error.")}flush(){if(!this.buffer.length&&!this.trailingCR)return[];const t=[this.buffer.join("")];return this.buffer=[],this.trailingCR=!1,t}}O.NEWLINE_CHARS=new Set([`
`,"\r","\v","\f","","","","","\u2028","\u2029"]);O.NEWLINE_REGEXP=/\r\n|[\n\r\x0b\x0c\x1c\x1d\x1e\x85\u2028\u2029]/g;function mr(e,t){const r=e.indexOf(t);return r!==-1?[e.substring(0,r),t,e.substring(r+t.length)]:[e,"",""]}function je(e){if(e[Symbol.asyncIterator])return e;const t=e.getReader();return{async next(){try{const r=await t.read();return r?.done&&t.releaseLock(),r}catch(r){throw t.releaseLock(),r}},async return(){const r=t.cancel();return t.releaseLock(),await r,{done:!0,value:void 0}},[Symbol.asyncIterator](){return this}}}const pt=e=>e!=null&&typeof e=="object"&&typeof e.url=="string"&&typeof e.blob=="function",ft=e=>e!=null&&typeof e=="object"&&typeof e.name=="string"&&typeof e.lastModified=="number"&&Q(e),Q=e=>e!=null&&typeof e=="object"&&typeof e.size=="number"&&typeof e.type=="string"&&typeof e.text=="function"&&typeof e.slice=="function"&&typeof e.arrayBuffer=="function",gr=e=>ft(e)||pt(e)||tt(e);async function ht(e,t,r){if(e=await e,ft(e))return e;if(pt(e)){const s=await e.blob();t||(t=new URL(e.url).pathname.split(/[\\/]/).pop()??"unknown_file");const o=Q(s)?[await s.arrayBuffer()]:[s];return new ue(o,t,r)}const n=await yr(e);if(t||(t=br(e)??"unknown_file"),!r?.type){const s=n[0]?.type;typeof s=="string"&&(r={...r,type:s})}return new ue(n,t,r)}async function yr(e){let t=[];if(typeof e=="string"||ArrayBuffer.isView(e)||e instanceof ArrayBuffer)t.push(e);else if(Q(e))t.push(await e.arrayBuffer());else if(Er(e))for await(const r of e)t.push(r);else throw new Error(`Unexpected data type: ${typeof e}; constructor: ${e?.constructor?.name}; props: ${wr(e)}`);return t}function wr(e){return`[${Object.getOwnPropertyNames(e).map(r=>`"${r}"`).join(", ")}]`}function br(e){return ce(e.name)||ce(e.filename)||ce(e.path)?.split(/[\\/]/).pop()}const ce=e=>{if(typeof e=="string")return e;if(typeof Buffer<"u"&&e instanceof Buffer)return String(e)},Er=e=>e!=null&&typeof e=="object"&&typeof e[Symbol.asyncIterator]=="function",De=e=>e&&typeof e=="object"&&e.body&&e[Symbol.toStringTag]==="MultipartBody",ge=async e=>{const t=await Ar(e.body);return Qe(t,e)},Ar=async e=>{const t=new We;return await Promise.all(Object.entries(e||{}).map(([r,n])=>pe(t,r,n))),t},pe=async(e,t,r)=>{if(r!==void 0){if(r==null)throw new TypeError(`Received null for "${t}"; to pass null in FormData, you must use the string 'null'`);if(typeof r=="string"||typeof r=="number"||typeof r=="boolean")e.append(t,String(r));else if(gr(r)){const n=await ht(r);e.append(t,n)}else if(Array.isArray(r))await Promise.all(r.map(n=>pe(e,t+"[]",n)));else if(typeof r=="object")await Promise.all(Object.entries(r).map(([n,s])=>pe(e,`${t}[${n}]`,s)));else throw new TypeError(`Invalid value given to form, expected a string, number, boolean, object, Array, File or Blob but got ${r} instead`)}};var mt={},vr=function(e,t,r,n,s){if(typeof t=="function"?e!==t||!0:!t.has(e))throw new TypeError("Cannot write private member to an object whose class did not declare it");return t.set(e,r),r},xr=function(e,t,r,n){if(typeof t=="function"?e!==t||!0:!t.has(e))throw new TypeError("Cannot read private member from an object whose class did not declare it");return t.get(e)},Y;rt();async function gt(e){const{response:t}=e;if(e.options.stream)return k("response",t.status,t.url,t.headers,t.body),e.options.__streamClass?e.options.__streamClass.fromSSEResponse(t,e.controller):N.fromSSEResponse(t,e.controller);if(t.status===204)return null;if(e.options.__binaryResponse)return t;const n=t.headers.get("content-type")?.split(";")[0]?.trim();if(n?.includes("application/json")||n?.endsWith("+json")){const i=await t.json();return k("response",t.status,t.url,t.headers,i),i}const o=await t.text();return k("response",t.status,t.url,t.headers,o),o}class Z extends Promise{constructor(t,r=gt){super(n=>{n(null)}),this.responsePromise=t,this.parseResponse=r}_thenUnwrap(t){return new Z(this.responsePromise,async r=>t(await this.parseResponse(r),r))}asResponse(){return this.responsePromise.then(t=>t.response)}async withResponse(){const[t,r]=await Promise.all([this.parse(),this.asResponse()]);return{data:t,response:r}}parse(){return this.parsedPromise||(this.parsedPromise=this.responsePromise.then(this.parseResponse)),this.parsedPromise}then(t,r){return this.parse().then(t,r)}catch(t){return this.parse().catch(t)}finally(t){return this.parse().finally(t)}}class Sr{constructor({baseURL:t,baseURLOverridden:r,maxRetries:n=2,timeout:s=6e4,httpAgent:o,fetch:i}){Y.set(this,void 0),this.baseURL=t,vr(this,Y,r),this.maxRetries=le("maxRetries",n),this.timeout=le("timeout",s),this.httpAgent=o,this.fetch=i??Ve}authHeaders(t){return{}}defaultHeaders(t){return{Accept:"application/json",...["head","get"].includes(t.method)?{}:{"Content-Type":"application/json"},"User-Agent":this.getUserAgent(),...Cr(),...this.authHeaders(t)}}validateHeaders(t,r){}defaultIdempotencyKey(){return`stainless-node-retry-${Lr()}`}get(t,r){return this.methodRequest("get",t,r)}post(t,r){return this.methodRequest("post",t,r)}patch(t,r){return this.methodRequest("patch",t,r)}put(t,r){return this.methodRequest("put",t,r)}delete(t,r){return this.methodRequest("delete",t,r)}methodRequest(t,r,n){return this.request(Promise.resolve(n).then(async s=>{const o=s&&Q(s?.body)?new DataView(await s.body.arrayBuffer()):s?.body instanceof DataView?s.body:s?.body instanceof ArrayBuffer?new DataView(s.body):s&&ArrayBuffer.isView(s?.body)?new DataView(s.body.buffer):s?.body;return{method:t,path:r,...s,body:o}}))}getAPIList(t,r,n){return this.requestAPIList(r,{method:"get",path:t,...n})}calculateContentLength(t){if(typeof t=="string"){if(typeof Buffer<"u")return Buffer.byteLength(t,"utf8").toString();if(typeof TextEncoder<"u")return new TextEncoder().encode(t).length.toString()}else if(ArrayBuffer.isView(t))return t.byteLength.toString();return null}async buildRequest(t,{retryCount:r=0}={}){const n={...t},{method:s,path:o,query:i,defaultBaseURL:a,headers:c={}}=n,l=ArrayBuffer.isView(n.body)||n.__binaryRequest&&typeof n.body=="string"?n.body:De(n.body)?n.body.body:n.body?JSON.stringify(n.body,null,2):null,u=this.calculateContentLength(l),d=this.buildURL(o,i,a);"timeout"in n&&le("timeout",n.timeout),n.timeout=n.timeout??this.timeout;const p=n.httpAgent??this.httpAgent??Ze(d),f=n.timeout+1e3;typeof p?.options?.timeout=="number"&&f>(p.options.timeout??0)&&(p.options.timeout=f),this.idempotencyHeader&&s!=="get"&&(t.idempotencyKey||(t.idempotencyKey=this.defaultIdempotencyKey()),c[this.idempotencyHeader]=t.idempotencyKey);const m=this.buildHeaders({options:n,headers:c,contentLength:u,retryCount:r});return{req:{method:s,...l&&{body:l},headers:m,...p&&{agent:p},signal:n.signal??null},url:d,timeout:n.timeout}}buildHeaders({options:t,headers:r,contentLength:n,retryCount:s}){const o={};n&&(o["content-length"]=n);const i=this.defaultHeaders(t);return ze(o,i),ze(o,r),De(t.body)&&L!=="node"&&delete o["content-type"],H(i,"x-stainless-retry-count")===void 0&&H(r,"x-stainless-retry-count")===void 0&&(o["x-stainless-retry-count"]=String(s)),H(i,"x-stainless-timeout")===void 0&&H(r,"x-stainless-timeout")===void 0&&t.timeout&&(o["x-stainless-timeout"]=String(Math.trunc(t.timeout/1e3))),this.validateHeaders(o,r),o}async prepareOptions(t){}async prepareRequest(t,{url:r,options:n}){}parseHeaders(t){return t?Symbol.iterator in t?Object.fromEntries(Array.from(t).map(r=>[...r])):{...t}:{}}makeStatusError(t,r,n,s){return y.generate(t,r,n,s)}request(t,r=null){return new Z(this.makeRequest(t,r))}async makeRequest(t,r){const n=await t,s=n.maxRetries??this.maxRetries;r==null&&(r=s),await this.prepareOptions(n);const{req:o,url:i,timeout:a}=await this.buildRequest(n,{retryCount:s-r});if(await this.prepareRequest(o,{url:i,options:n}),k("request",i,n,o.headers),n.signal?.aborted)throw new de;const c=new AbortController,l=await this.fetchWithTimeout(i,o,a,c).catch(fe);if(l instanceof Error){if(n.signal?.aborted)throw new de;if(r)return this.retryRequest(n,r);throw l.name==="AbortError"?new nt:new X({cause:l})}const u=Ir(l.headers);if(!l.ok){if(r&&this.shouldRetry(l)){const ae=`retrying, ${r} attempts remaining`;return k(`response (error; ${ae})`,l.status,i,u),this.retryRequest(n,r,u)}const d=await l.text().catch(ae=>fe(ae).message),p=Tr(d),f=p?void 0:d;throw k(`response (error; ${r?"(error; no more retries left)":"(error; not retryable)"})`,l.status,i,u,f),this.makeStatusError(l.status,p,f,u)}return{response:l,options:n,controller:c}}requestAPIList(t,r){const n=this.makeRequest(r,null);return new Rr(this,n,t)}buildURL(t,r,n){const s=!xr(this,Y)&&n||this.baseURL,o=Nr(t)?new URL(t):new URL(s+(s.endsWith("/")&&t.startsWith("/")?t.slice(1):t)),i=this.defaultQuery();return Pr(i)||(r={...i,...r}),typeof r=="object"&&r&&!Array.isArray(r)&&(o.search=this.stringifyQuery(r)),o.toString()}stringifyQuery(t){return Object.entries(t).filter(([r,n])=>typeof n<"u").map(([r,n])=>{if(typeof n=="string"||typeof n=="number"||typeof n=="boolean")return`${encodeURIComponent(r)}=${encodeURIComponent(n)}`;if(n===null)return`${encodeURIComponent(r)}=`;throw new w(`Cannot stringify type ${typeof n}; Expected string, number, boolean, or null. If you need to pass nested query parameters, you can manually encode them, e.g. { query: { 'foo[key1]': value1, 'foo[key2]': value2 } }, and please open a GitHub issue requesting better support for your use case.`)}).join("&")}async fetchWithTimeout(t,r,n,s){const{signal:o,...i}=r||{};o&&o.addEventListener("abort",()=>s.abort());const a=setTimeout(()=>s.abort(),n),c={signal:s.signal,...i};return c.method&&(c.method=c.method.toUpperCase()),this.fetch.call(void 0,t,c).finally(()=>{clearTimeout(a)})}shouldRetry(t){const r=t.headers.get("x-should-retry");return r==="true"?!0:r==="false"?!1:t.status===408||t.status===409||t.status===429||t.status>=500}async retryRequest(t,r,n){let s;const o=n?.["retry-after-ms"];if(o){const a=parseFloat(o);Number.isNaN(a)||(s=a)}const i=n?.["retry-after"];if(i&&!s){const a=parseFloat(i);Number.isNaN(a)?s=Date.parse(i)-Date.now():s=a*1e3}if(!(s&&0<=s&&s<60*1e3)){const a=t.maxRetries??this.maxRetries;s=this.calculateDefaultRetryTimeoutMillis(r,a)}return await kr(s),this.makeRequest(t,r-1)}calculateDefaultRetryTimeoutMillis(t,r){const o=r-t,i=Math.min(.5*Math.pow(2,o),8),a=1-Math.random()*.25;return i*a*1e3}getUserAgent(){return`${this.constructor.name}/JS ${$}`}}Y=new WeakMap;class Rr extends Z{constructor(t,r,n){super(r,async s=>new n(t,s.response,await gt(s),s.options))}async*[Symbol.asyncIterator](){const t=await this;for await(const r of t)yield r}}const Ir=e=>new Proxy(Object.fromEntries(e.entries()),{get(t,r){const n=r.toString();return t[n.toLowerCase()]||t[n]}}),Or=()=>{if(typeof Deno<"u"&&Deno.build!=null)return{"X-Stainless-Lang":"js","X-Stainless-Package-Version":$,"X-Stainless-OS":Fe(Deno.build.os),"X-Stainless-Arch":Ue(Deno.build.arch),"X-Stainless-Runtime":"deno","X-Stainless-Runtime-Version":typeof Deno.version=="string"?Deno.version:Deno.version?.deno??"unknown"};if(typeof EdgeRuntime<"u")return{"X-Stainless-Lang":"js","X-Stainless-Package-Version":$,"X-Stainless-OS":"Unknown","X-Stainless-Arch":`other:${EdgeRuntime}`,"X-Stainless-Runtime":"edge","X-Stainless-Runtime-Version":process.version};if(Object.prototype.toString.call(typeof process<"u"?process:0)==="[object process]")return{"X-Stainless-Lang":"js","X-Stainless-Package-Version":$,"X-Stainless-OS":Fe(process.platform),"X-Stainless-Arch":Ue(process.arch),"X-Stainless-Runtime":"node","X-Stainless-Runtime-Version":process.version};const e=_r();return e?{"X-Stainless-Lang":"js","X-Stainless-Package-Version":$,"X-Stainless-OS":"Unknown","X-Stainless-Arch":"unknown","X-Stainless-Runtime":`browser:${e.browser}`,"X-Stainless-Runtime-Version":e.version}:{"X-Stainless-Lang":"js","X-Stainless-Package-Version":$,"X-Stainless-OS":"Unknown","X-Stainless-Arch":"unknown","X-Stainless-Runtime":"unknown","X-Stainless-Runtime-Version":"unknown"}};function _r(){if(typeof navigator>"u"||!navigator)return null;const e=[{key:"edge",pattern:/Edge(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/},{key:"ie",pattern:/MSIE(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/},{key:"ie",pattern:/Trident(?:.*rv\:(\d+)\.(\d+)(?:\.(\d+))?)?/},{key:"chrome",pattern:/Chrome(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/},{key:"firefox",pattern:/Firefox(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/},{key:"safari",pattern:/(?:Version\W+(\d+)\.(\d+)(?:\.(\d+))?)?(?:\W+Mobile\S*)?\W+Safari/}];for(const{key:t,pattern:r}of e){const n=r.exec(navigator.userAgent);if(n){const s=n[1]||0,o=n[2]||0,i=n[3]||0;return{browser:t,version:`${s}.${o}.${i}`}}}return null}const Ue=e=>e==="x32"?"x32":e==="x86_64"||e==="x64"?"x64":e==="arm"?"arm":e==="aarch64"||e==="arm64"?"arm64":e?`other:${e}`:"unknown",Fe=e=>(e=e.toLowerCase(),e.includes("ios")?"iOS":e==="android"?"Android":e==="darwin"?"MacOS":e==="win32"?"Windows":e==="freebsd"?"FreeBSD":e==="openbsd"?"OpenBSD":e==="linux"?"Linux":e?`Other:${e}`:"Unknown");let Ge;const Cr=()=>Ge??(Ge=Or()),Tr=e=>{try{return JSON.parse(e)}catch{return}},$r=/^[a-z][a-z0-9+.-]*:/i,Nr=e=>$r.test(e),kr=e=>new Promise(t=>setTimeout(t,e)),le=(e,t)=>{if(typeof t!="number"||!Number.isInteger(t))throw new w(`${e} must be an integer`);if(t<0)throw new w(`${e} must be a positive integer`);return t},fe=e=>{if(e instanceof Error)return e;if(typeof e=="object"&&e!==null)try{return new Error(JSON.stringify(e))}catch{}return new Error(e)},qe=e=>{if(typeof process<"u")return mt?.[e]?.trim()??void 0;if(typeof Deno<"u")return Deno.env?.get?.(e)?.trim()};function Pr(e){if(!e)return!0;for(const t in e)return!1;return!0}function Mr(e,t){return Object.prototype.hasOwnProperty.call(e,t)}function ze(e,t){for(const r in t){if(!Mr(t,r))continue;const n=r.toLowerCase();if(!n)continue;const s=t[r];s===null?delete e[n]:s!==void 0&&(e[n]=s)}}function k(e,...t){typeof process<"u"&&mt?.DEBUG==="true"&&console.log(`Groq:DEBUG:${e}`,...t)}const Lr=()=>"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,e=>{const t=Math.random()*16|0;return(e==="x"?t:t&3|8).toString(16)}),jr=()=>typeof window<"u"&&typeof window.document<"u"&&typeof navigator<"u",Dr=e=>typeof e?.get=="function",H=(e,t)=>{const r=t.toLowerCase();if(Dr(e)){const n=t[0]?.toUpperCase()+t.substring(1).replace(/([^\w])(\w)/g,(s,o,i)=>o+i.toUpperCase());for(const s of[t,r,t.toUpperCase(),n]){const o=e.get(s);if(o)return o}}for(const[n,s]of Object.entries(e))if(n.toLowerCase()===r)return Array.isArray(s)?(s.length<=1||console.warn(`Received ${s.length} entries for the ${t} header, using the first entry.`),s[0]):s};class b{constructor(t){this._client=t}}class yt extends b{create(t,r){return this._client.post("/openai/v1/audio/speech",{body:t,...r,headers:{Accept:"audio/wav",...r?.headers},__binaryResponse:!0})}}class wt extends b{create(t,r){return this._client.post("/openai/v1/audio/transcriptions",ge({body:t,...r}))}}class bt extends b{create(t,r){return this._client.post("/openai/v1/audio/translations",ge({body:t,...r}))}}class G extends b{constructor(){super(...arguments),this.speech=new yt(this._client),this.transcriptions=new wt(this._client),this.translations=new bt(this._client)}}G.Speech=yt;G.Transcriptions=wt;G.Translations=bt;class Et extends b{create(t,r){return this._client.post("/openai/v1/batches",{body:t,...r})}retrieve(t,r){return this._client.get(`/openai/v1/batches/${t}`,r)}list(t){return this._client.get("/openai/v1/batches",t)}cancel(t,r){return this._client.post(`/openai/v1/batches/${t}/cancel`,r)}}let At=class extends b{create(t,r){return this._client.post("/openai/v1/chat/completions",{body:t,...r,stream:t.stream??!1})}};class ye extends b{constructor(){super(...arguments),this.completions=new At(this._client)}}ye.Completions=At;class vt extends b{}class xt extends b{create(t,r){return this._client.post("/openai/v1/embeddings",{body:t,...r})}}class St extends b{create(t,r){return this._client.post("/openai/v1/files",ge({body:t,...r}))}list(t){return this._client.get("/openai/v1/files",t)}delete(t,r){return this._client.delete(`/openai/v1/files/${t}`,r)}content(t,r){return this._client.get(`/openai/v1/files/${t}/content`,{...r,headers:{Accept:"application/octet-stream",...r?.headers},__binaryResponse:!0})}info(t,r){return this._client.get(`/openai/v1/files/${t}`,r)}}class Rt extends b{retrieve(t,r){return this._client.get(`/openai/v1/models/${t}`,r)}list(t){return this._client.get("/openai/v1/models",t)}delete(t,r){return this._client.delete(`/openai/v1/models/${t}`,r)}}var It,Ot;class h extends Sr{constructor({baseURL:t=qe("GROQ_BASE_URL"),apiKey:r=qe("GROQ_API_KEY"),...n}={}){if(r===void 0)throw new w("The GROQ_API_KEY environment variable is missing or empty; either provide it, or instantiate the Groq client with an apiKey option, like new Groq({ apiKey: 'My API Key' }).");const s={apiKey:r,...n,baseURL:t||"https://api.groq.com"};if(!s.dangerouslyAllowBrowser&&jr())throw new w(`It looks like you're running in a browser-like environment.

This is disabled by default, as it risks exposing your secret API credentials to attackers.
If you understand the risks and have appropriate mitigations in place,
you can set the \`dangerouslyAllowBrowser\` option to \`true\`, e.g.,

new Groq({ apiKey, dangerouslyAllowBrowser: true })`);super({baseURL:s.baseURL,baseURLOverridden:t?t!=="https://api.groq.com":!1,timeout:s.timeout??6e4,httpAgent:s.httpAgent,maxRetries:s.maxRetries,fetch:s.fetch}),It.add(this),this.completions=new vt(this),this.chat=new ye(this),this.embeddings=new xt(this),this.audio=new G(this),this.models=new Rt(this),this.batches=new Et(this),this.files=new St(this),this._options=s,this.apiKey=r}defaultQuery(){return this._options.defaultQuery}defaultHeaders(t){return{...super.defaultHeaders(t),...this._options.defaultHeaders}}authHeaders(t){return{Authorization:`Bearer ${this.apiKey}`}}}Ot=h,It=new WeakSet;h.Groq=Ot;h.DEFAULT_TIMEOUT=6e4;h.GroqError=w;h.APIError=y;h.APIConnectionError=X;h.APIConnectionTimeoutError=nt;h.APIUserAbortError=de;h.NotFoundError=at;h.ConflictError=ct;h.RateLimitError=ut;h.BadRequestError=st;h.AuthenticationError=ot;h.InternalServerError=dt;h.PermissionDeniedError=it;h.UnprocessableEntityError=lt;h.toFile=ht;h.fileFromPath=et;h.Completions=vt;h.Chat=ye;h.Embeddings=xt;h.Audio=G;h.Models=Rt;h.Batches=Et;h.Files=St;let _=null;const ee=e=>{_=new h({apiKey:e,dangerouslyAllowBrowser:!0}),chrome.storage.local.set({groqApiKey:e})};chrome.storage.local.get(["groqApiKey"],e=>{e.groqApiKey&&ee(e.groqApiKey)});const te=e=>{const t=e.match(/\{[\s\S]*\}/);return t?t[0]:e},re=async(e,t={})=>{if(!_)throw new Error("Groq API not initialized");const{groqModel:r}=await chrome.storage.local.get(["groqModel"]),n=r||"llama-3.3-70b-versatile";return(await _.chat.completions.create({messages:[{role:"user",content:e}],model:n,temperature:t.temperature||.7,max_tokens:t.maxTokens||2048})).choices[0]?.message?.content||""},Ur=async(e,t)=>{if(!_){const n=await chrome.storage.local.get(["groqApiKey"]);if(n.groqApiKey)ee(n.groqApiKey);else return{error:"Groq API not initialized. Please provide API Key."}}const r=`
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
    
    IMPORTANT: 'remediation.type' is REQUIRED if remediation is provided.`;try{const n=await re(r);try{const s=te(n.replace(/```json/g,"").replace(/```/g,"").trim()),o=JSON.parse(s);return o.remediation&&!["setAttribute","removeAttribute","setText","replaceElement"].includes(o.remediation.type)&&(console.warn("Invalid remediation type from Groq:",o.remediation.type),o.remediation=null),o}catch(s){return console.warn("Groq JSON parse error:",s,"Raw text:",n),{explanation:n,fix:"",remediation:null}}}catch(n){return console.error("Groq Error:",n),{error:"Failed to generate fix with Groq. Please check your API Key."}}},Fr=async e=>({error:"Groq does not support image analysis. Please use Gemini for alt text suggestions."}),Gr=async(e,t)=>{if(!_){const n=await chrome.storage.local.get(["groqApiKey"]);if(n.groqApiKey)ee(n.groqApiKey);else return{error:"Groq API not initialized."}}const r=`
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
`;try{const n=await re(r),s=te(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("Groq Analysis Error:",n),{error:"Failed to analyze page with Groq."}}},qr=async e=>{if(!_||e.length===0)return{patterns:[]};const t=e.map(n=>({id:n.id,impact:n.impact,count:n.nodes.length})),r=`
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
`;try{const n=await re(r),s=te(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("Groq Pattern Detection Error:",n),{patterns:[]}}},zr=async e=>{if(!_||e.length===0)return{priorities:[]};const t=`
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
`;try{const r=await re(t),n=te(r.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(n)}catch(r){return console.error("Groq Priority Ranking Error:",r),{priorities:[]}}};let C=null;const Br="https://openrouter.ai/api/v1/chat/completions",K="openai/gpt-3.5-turbo",ne=e=>{C=e,chrome.storage.local.set({openRouterApiKey:e})};chrome.storage.local.get(["openRouterApiKey"],e=>{e.openRouterApiKey&&ne(e.openRouterApiKey)});const se=e=>{const t=e.match(/\{[\s\S]*\}/);return t?t[0]:e},q=async(e,t={})=>{if(!C)throw new Error("OpenRouter API not initialized");let r=t.model||K;try{const n=await fetch(Br,{method:"POST",headers:{Authorization:`Bearer ${C}`,"HTTP-Referer":chrome.runtime.getURL("/"),"X-Title":"AccessiSense Extension","Content-Type":"application/json"},body:JSON.stringify({model:r,messages:[{role:"user",content:e}],temperature:.3,max_tokens:1500})});if(!n.ok){let o=`HTTP ${n.status}`;try{const i=await n.json();o=i.error?.message||i.message||o,console.error("OpenRouter Error Response:",i)}catch{console.error("OpenRouter Response Text:",await n.text())}if(n.status===404&&r!==K)return console.warn(`Model ${r} not found, falling back to ${K}`),q(e,{...t,model:K});throw new Error(`OpenRouter API Error: ${o}`)}const s=await n.json();if(s.error)throw new Error(`OpenRouter Error: ${s.error.message||JSON.stringify(s.error)}`);if(!s.choices||!s.choices[0]||!s.choices[0].message)throw console.error("Unexpected response format:",s),new Error("Unexpected response format from OpenRouter");return s.choices[0].message.content||""}catch(n){throw console.error("API Call Error:",n),n}},Hr=async(e,t)=>{if(!C){const s=await chrome.storage.local.get(["openRouterApiKey"]);if(s.openRouterApiKey)ne(s.openRouterApiKey);else return{error:"OpenRouter API not initialized. Please provide API Key."}}const n=`You are an accessibility expert. Fix this HTML accessibility error.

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
}`;try{const s=await q(n);try{const o=se(s.replace(/```json/g,"").replace(/```/g,"").trim()),i=JSON.parse(o);return i.remediation&&!["setAttribute","removeAttribute","setText","replaceElement"].includes(i.remediation.type)&&(i.remediation=null),i}catch(o){return console.error("JSON Parse Error:",o),{explanation:s,fix:"",remediation:null}}}catch(s){return console.error("OpenRouter Error:",s),{error:"Failed to generate fix with OpenRouter."}}},Kr=async e=>({error:"OpenRouter free models may not ensure vision support. Use Gemini."}),Jr=async(e,t)=>{if(!C){const s=await chrome.storage.local.get(["openRouterApiKey"]);if(s.openRouterApiKey)ne(s.openRouterApiKey);else return{error:"OpenRouter API not initialized."}}const n=`You are an accessibility auditor. Analyze these issues ONLY:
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
}`;try{const s=await q(n),o=se(s.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(o)}catch(s){return console.error("OpenRouter Analysis Error:",s),{error:"Failed to analyze page with OpenRouter."}}},Yr=async e=>{if(!C||e.length===0)return{patterns:[]};const r=`Identify patterns in these accessibility issues ONLY:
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
}`;try{const n=await q(r),s=se(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("OpenRouter Pattern Detection Error:",n),{patterns:[]}}},Vr=async e=>{if(!C||e.length===0)return{priorities:[]};const r=`Rank these accessibility issues by fix priority:
${e.slice(0,15).map((n,s)=>`${s+1}. ${n.id}: ${n.help} (${n.impact}, ${n.nodes.length} occurrences)`).join(`
`)}

RESPOND ONLY WITH THIS JSON:
{
  "priorities": [
    {"index": 1, "issueId": "issue-id", "reason": "Why this is highest priority"},
    {"index": 2, "issueId": "issue-id", "reason": "Why this is second priority"}
  ]
}`;try{const n=await q(r),s=se(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("OpenRouter Priority Ranking Error:",n),{priorities:[]}}};let A=null;const Wr="https://api.bytez.com/models/v2/openai/v1",_t="openai/gpt-oss-120b";let V=_t;const oe=e=>{A=e,chrome.storage.local.set({bytezApiKey:e}),chrome.storage.local.get(["bytezModel"],t=>{t.bytezModel&&(V=t.bytezModel)})};chrome.storage.local.get(["bytezApiKey","bytezModel"],e=>{e.bytezApiKey&&(A=e.bytezApiKey),e.bytezModel&&(V=e.bytezModel)});const ie=e=>{if(typeof e!="string")return JSON.stringify(e);const t=e.match(/\{[\s\S]*\}/);return t?t[0]:e},z=async(e,t={})=>{if(!A)throw new Error("Bytez API not initialized. Please provide a valid API key.");const r=await chrome.storage.local.get(["bytezModel"]);r.bytezModel&&(V=r.bytezModel);const n=t.model||V||_t,s=`${Wr}/chat/completions`,o={model:n,messages:[{role:"user",content:e}],temperature:.7,max_tokens:2048,stream:!1};try{const i=await fetch(s,{method:"POST",headers:{Authorization:`Bearer ${A}`,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(o)});if(!i.ok){const l=await i.text();throw console.error(`API Response Status: ${i.status}`,l),new Error(`Bytez API Error: ${i.status} ${i.statusText}`)}const a=await i.json();return a.choices?.[0]?.message?.content||a.result?.content||a.output||a.message?.content||a.content||JSON.stringify(a)}catch(i){throw i}},Xr=async(e,t)=>{if(!A){const s=await chrome.storage.local.get(["bytezApiKey"]);if(s.bytezApiKey)oe(s.bytezApiKey);else return{error:"Bytez API not initialized. Please provide API Key."}}const r=t.substring(0,300)+(t.length>300?"...":""),n=`Fix this accessibility issue:
Error: ${e.help}
Code: ${r}
Impact: ${e.impact}

Respond in JSON:
{"explanation": "brief fix explanation", "fix": "corrected code", "remediation": {"type": "setAttribute", "target": "selector", "attribute": "attr", "value": "val"}}`;try{const s=await z(n);try{const o=ie(s.replace(/```json/g,"").replace(/```/g,"").trim()),i=JSON.parse(o);return i.remediation&&!["setAttribute","removeAttribute","setText","replaceElement"].includes(i.remediation.type)&&(i.remediation=null),i}catch(o){return console.error("JSON Parse Error:",o),{explanation:s,fix:"",remediation:null,error:"Could not parse AI response as JSON"}}}catch(s){return console.error("Bytez Error:",s),{error:`Failed to generate fix: ${s.message}`}}},Qr=async e=>{if(!A){const r=await chrome.storage.local.get(["bytezApiKey"]);if(r.bytezApiKey)oe(r.bytezApiKey);else return{error:"Bytez API not initialized."}}const t="Generate descriptive alt text (under 125 chars): Brief, descriptive text for screen readers.";try{return{altText:(await z(t)).trim()}}catch(r){return console.error("Bytez Alt Text Error:",r),{error:"Failed to generate alt text suggestion."}}},Zr=async(e,t)=>{if(!A){const n=await chrome.storage.local.get(["bytezApiKey"]);if(n.bytezApiKey)oe(n.bytezApiKey);else return{error:"Bytez API not initialized."}}const r=`Audit accessibility issues on: ${t.url}
Total Issues: ${e.length}
Types: ${e.map(n=>n.id).join(", ")}

Respond JSON:
{"score": 75, "priorities": ["issue1", "issue2"], "patterns": ["pattern1"], "quickWins": ["fix1"], "summary": "brief text"}`;try{const n=await z(r),s=ie(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("Bytez Analysis Error:",n),{error:"Failed to analyze page",score:0,priorities:[],patterns:[],quickWins:[],summary:""}}},en=async e=>{if(!A||e.length===0)return{patterns:[]};const t=e.map(n=>({id:n.id,impact:n.impact,count:n.nodes.length})),r=`Find patterns:
${JSON.stringify(t,null,2)}

Respond JSON:
{"patterns": [{"type": "name", "issues": ["id1"], "suggestion": "fix"}]}`;try{const n=await z(r),s=ie(n.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(s)}catch(n){return console.error("Bytez Pattern Detection Error:",n),{patterns:[]}}},tn=async e=>{if(!A||e.length===0)return{priorities:[]};const t=`Rank by priority:
${e.slice(0,10).map((r,n)=>`${n+1}. ${r.help} (${r.impact})`).join(`
`)}

Respond JSON:
{"priorities": [{"index": 0, "reason": "highest impact"}]}`;try{const r=await z(t),n=ie(r.replace(/```json/g,"").replace(/```/g,"").trim());return JSON.parse(n)}catch(r){return console.error("Bytez Priority Ranking Error:",r),{priorities:[]}}};let S="auto";const he=["auto","gemini","groq","openrouter","bytez"],P="aiProvider",rn=()=>{chrome.storage.local.get([P],e=>{e[P]&&he.includes(e[P])&&(S=e[P])})},nn=e=>he.includes(e)?(S=e,chrome.storage.local.set({[P]:e},()=>{if(chrome.runtime.lastError)return console.error("Failed to save provider preference:",chrome.runtime.lastError),!1}),!0):(console.error(`Invalid provider: ${e}. Must be one of ${he.join(", ")}`),!1),B=async(e,t,r,n,...s)=>{if(S==="auto")try{const o=await e(...s);return o?.error?(console.warn("Gemini failed, attempting fallback to Groq...",o.error),await t(...s)):o}catch(o){console.warn("Gemini error, attempting fallback to Groq...",o);try{return await t(...s)}catch(i){return console.error("Both providers failed:",{gemini:o,groq:i}),{error:"All AI providers failed. Please check your API keys and try again."}}}if(S==="gemini")try{return await e(...s)}catch(o){return console.error("Gemini error:",o),{error:"Gemini service failed. Please check your API key."}}if(S==="groq")try{return await t(...s)}catch(o){return console.error("Groq error:",o),{error:"Groq service failed. Please check your API key."}}if(S==="openrouter")try{return await r(...s)}catch(o){return console.error("OpenRouter error:",o),{error:"OpenRouter service failed. Please check your API key."}}if(S==="bytez")try{return await n(...s)}catch(o){return console.error("Bytez error:",o),{error:"Bytez service failed. Please check your API key."}}return{error:`Invalid AI provider: ${S}`}},sn=async(e,t)=>!e||!t?{error:"Issue and HTML context are required."}:await B(ir,Ur,Hr,Xr,e,t),on=async e=>e?await B(ar,Fr,Kr,Qr,e):{error:"Image data is required."},an=async(e,t,r=null)=>!e||!Array.isArray(e)||!t?{error:"Violations array and page context are required."}:await B(cr,Gr,Jr,Zr,e,t,r),cn=async e=>!e||!Array.isArray(e)?{error:"Violations array is required."}:await B(lr,qr,Yr,en,e),ln=async e=>!e||!Array.isArray(e)?{error:"Violations array is required."}:await B(ur,zr,Vr,tn,e),un=e=>!e||typeof e!="string"?(console.error("Invalid Gemini API key provided."),!1):(F(e),!0),dn=e=>!e||typeof e!="string"?(console.error("Invalid Groq API key provided."),!1):(ee(e),!0),pn=e=>!e||typeof e!="string"?(console.error("Invalid OpenRouter API key provided."),!1):(ne(e),!0),fn=e=>!e||typeof e!="string"?(console.error("Invalid Bytez API key provided."),!1):(oe(e),!0);chrome.runtime.onMessage.addListener((e,t,r)=>{if(!e||typeof e!="object"){r({error:"Invalid request format."});return}const s={analyze_issue:async()=>!e.issue||!e.html?{error:"Issue and HTML are required."}:await sn(e.issue,e.html),generate_alt_text:async()=>e.imageBase64?await on(e.imageBase64):{error:"Image data is required."},analyze_page:async()=>!e.violations||!e.pageContext?{error:"Violations and page context are required."}:await an(e.violations,e.pageContext,e.keyboardResults),detect_patterns:async()=>e.violations?await cn(e.violations):{error:"Violations are required."},prioritize_issues:async()=>e.violations?await ln(e.violations):{error:"Violations are required."},set_api_key:()=>e.apiKey?{success:un(e.apiKey)}:{error:"API key is required.",success:!1},set_groq_api_key:()=>e.apiKey?{success:dn(e.apiKey)}:{error:"API key is required.",success:!1},set_openrouter_api_key:()=>e.apiKey?{success:pn(e.apiKey)}:{error:"API key is required.",success:!1},set_bytez_api_key:()=>e.apiKey?{success:fn(e.apiKey)}:{error:"API key is required.",success:!1},capture_screenshot:async()=>{if(!t.tab||!t.tab.id)return{error:"No tab ID available for screenshot."};try{return{imageBase64:await chrome.tabs.captureVisibleTab(t.tab.windowId,{format:"png"})}}catch(o){return console.error("Screenshot capture failed:",o),{error:"Failed to capture screenshot: "+o.message}}},set_ai_provider:()=>e.provider?{success:nn(e.provider)}:{error:"Provider is required.",success:!1}}[e.action];if(!s){r({error:`Unknown action: ${e.action}`});return}return Promise.resolve(s()).then(r).catch(o=>{console.error("Handler error:",o),r({error:o.message||"An error occurred."})}),!0});rn();const hn=async e=>{const t=[],r=[{name:"Mobile",width:375,height:667},{name:"Tablet",width:768,height:1024},{name:"Desktop",width:1440,height:900}];for(const n of e){const s={url:n,timestamp:new Date().toISOString(),viewports:[],keyboardResults:null,aiInsights:null,metrics:null};try{const o=await chrome.tabs.create({url:n,active:!0}),i=o.id,a=o.windowId;await new Promise(c=>{const l=(u,d)=>{u===i&&d.status==="complete"&&(chrome.tabs.onUpdated.removeListener(l),c())};chrome.tabs.onUpdated.addListener(l)}),await new Promise(c=>setTimeout(c,2e3));for(const c of r){await chrome.windows.update(a,{width:c.width,height:c.height,state:"normal"}),await new Promise(d=>setTimeout(d,1e3));let l=null,u=3;for(;u>0;)try{if(l=await chrome.tabs.sendMessage(i,{action:"run_scan",includeScreenshots:!0}),l)break}catch{await new Promise(p=>setTimeout(p,1e3)),u--}l&&(s.viewports.push({name:c.name,dimensions:`${c.width}x${c.height}`,issues:l.issues||[],environment:l.environment}),c.name==="Desktop"&&(s.metrics=l.metrics))}await chrome.windows.update(a,{width:1440,height:900});try{const c=await chrome.tabs.sendMessage(i,{action:"run_keyboard_test"});s.keyboardResults=c?.results}catch{console.warn("Keyboard test failed for page:",n)}try{const c=s.viewports.reduce((u,d)=>[...u,...d.issues],[]),l=await chrome.tabs.sendMessage(i,{action:"run_ai_analysis",issues:c,keyboardResults:s.keyboardResults});s.aiInsights=l?.insights}catch{console.warn("AI analysis failed for page:",n)}t.push(s),await chrome.tabs.remove(i)}catch(o){console.error(`Error scanning ${n}:`,o),t.push({url:n,timestamp:new Date().toISOString(),error:o.message,viewports:[]})}}return t},mn=e=>{const t=new Date().toLocaleString();let r=0,n=0;const s={A:0,AA:0,AAA:0};e.forEach(a=>{const c=new Map;(a.viewports||[]).forEach(l=>{(l.issues||[]).forEach(u=>{c.has(u.id)||(c.set(u.id,u),u.wcagLevel&&(s[u.wcagLevel]=(s[u.wcagLevel]||0)+1))})}),r+=c.size,n+=a.keyboardResults?.totalIssues||0});const o=a=>a?String(a).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;"):"";return`<!DOCTYPE html>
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
        <span>📅 ${t}</span>
        <span>🖥️ Multi-Viewport Scan</span>
        <span>📑 ${e.length} Pages Audited</span>
      </div>
    </div>

    <div class="summary-section">
      <div class="section-title">Global Health</div>
      <div class="summary-grid">
        <div class="stat-card">
          <h3>${r}</h3>
          <p>Total Unique Violations</p>
        </div>
        <div class="stat-card">
          <h3>${n}</h3>
          <p>Keyboard Sequence Traps</p>
        </div>
        <div class="stat-card">
           <h3>${s.AA}</h3>
           <p>Level AA Issues</p>
        </div>
        <div class="stat-card">
           <h3>${e.reduce((a,c)=>a+(c.viewports?.length||0),0)}</h3>
           <p>Total Viewports Tested</p>
        </div>
      </div>

      <div class="section-title">Audit Log</div>

      ${e.map((a,c)=>`
        <div class="page-audit-block">
          <div class="page-audit-header">
            <div class="page-title-row">
              <div>
                <h2>${new URL(a.url).pathname||"Root Index"}</h2>
                <p style="color: var(--primary); font-weight: 600;">${a.url}</p>
              </div>
              <div class="badge success-badge">Score: ${a.aiInsights?.score||"N/A"}/100</div>
            </div>

            ${a.metrics?`
              <div class="metrics-bar">
                <div class="metric-item">
                  <span class="metric-value">${a.metrics.domDepth}</span>
                  <span class="metric-label">DOM Depth</span>
                </div>
                <div class="metric-item">
                  <span class="metric-value">${Math.round(a.metrics.pageWeight/1024)} KB</span>
                  <span class="metric-label">Page Weight</span>
                </div>
                <div class="metric-item">
                  <span class="metric-value">${Math.round(a.metrics.loadTime)}ms</span>
                  <span class="metric-label">Load Time</span>
                </div>
                <div class="metric-item">
                  <span class="metric-value">${a.metrics.interactiveElements}</span>
                  <span class="metric-label">Interactive El.</span>
                </div>
              </div>
            `:""}
          </div>

          <div class="viewport-tabs">
            ${(a.viewports||[]).map(l=>`
              <div class="viewport-tab active">${l.name} (${l.issues.length})</div>
            `).join("")}
          </div>

          <div class="tab-content">
             ${a.aiInsights?`
                <div style="background: #f5f3ff; padding: 2.5rem; border-radius: 24px; border: 1px solid #ddd6fe; margin-bottom: 3rem;">
                  <h4 style="color: #6d28d9; font-weight: 900; margin-bottom: 1rem;">✨ AI Strategic Insights</h4>
                  <p style="font-weight: 500; font-size: 1.1rem; color: #4c1d95; margin-bottom: 1.5rem;">${o(a.aiInsights.summary)}</p>
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem;">
                    <div>
                      <h5 style="text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.1em; color: #7c3aed; margin-bottom: 1rem;">Priorities</h5>
                      <ul style="padding-left: 1.2rem; color: #5b21b6;">
                         ${(a.aiInsights.priorities||[]).map(l=>`<li>${o(l)}</li>`).join("")}
                      </ul>
                    </div>
                    <div>
                      <h5 style="text-transform: uppercase; font-size: 0.75rem; letter-spacing: 0.1em; color: #059669; margin-bottom: 1rem;">Quick Wins</h5>
                      <ul style="padding-left: 1.2rem; color: #065f46;">
                         ${(a.aiInsights.quickWins||[]).map(l=>`<li>${o(l)}</li>`).join("")}
                      </ul>
                    </div>
                  </div>
                </div>
             `:""}

             ${(a.viewports||[]).map(l=>`
                <div style="margin-bottom: 4rem;">
                   <h3 style="margin-bottom: 2rem; display: flex; align-items: center; gap: 1rem;">
                      <span style="background: var(--slate-800); color: white; padding: 0.5rem 1rem; border-radius: 12px; font-size: 0.8rem;">${l.name}</span>
                      Issues Captured
                   </h3>
                   ${l.issues.length===0?'<p style="color: var(--success); font-weight: 700;">No accessibility issues detected for this viewport.</p>':l.issues.map(u=>`
                        <div class="issue-card">
                          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem;">
                             <div>
                               <span class="badge ${u.impact}">${u.impact}</span>
                               <span style="font-weight: 800; color: var(--slate-400); font-size: 0.75rem;">${u.id}</span>
                             </div>
                             <span style="font-size: 0.7rem; background: var(--slate-100); padding: 0.4rem 0.8rem; border-radius: 8px;">WCAG ${u.wcagLevel||"AA"}</span>
                          </div>
                          <h4 style="font-size: 1.4rem; font-weight: 900; margin-bottom: 0.5rem;">${o(u.help)}</h4>
                          <p style="color: var(--slate-600); margin-bottom: 1.5rem;">${o(u.description)}</p>
                          
                          <div class="occurrence-list">
                            ${u.nodes.map(d=>`
                               <div class="occurrence-item">
                                  <code style="font-size: 0.75rem; color: var(--danger); display:block; margin-bottom: 0.5rem;">${o(d.target.join(" > "))}</code>
                                  <p style="font-size: 0.85rem; font-weight: 600;">${o(d.failureSummary)}</p>
                                  ${d.screenshot?`<img src="${d.screenshot}" class="img-evidence" />`:""}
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
</html>`};console.log("AccessiSense background script loaded");chrome.runtime.onMessage.addListener((e,t,r)=>{if(e.action==="scan_multiple_pages")return hn(e.urls).then(n=>{try{const s=mn(n),i=new TextEncoder().encode(s);let a="";const c=i.byteLength;for(let d=0;d<c;d++)a+=String.fromCharCode(i[d]);const u=`data:text/html;base64,${btoa(a)}`;chrome.downloads.download({url:u,filename:`accessisense-audit-${Date.now()}.html`,saveAs:!1},d=>{chrome.runtime.lastError?(console.error("Download failed:",chrome.runtime.lastError),r({success:!1,error:chrome.runtime.lastError.message})):r({success:!0,downloadId:d})})}catch(s){console.error("Report generation error stack:",s.stack),r({success:!1,error:`${s.name}: ${s.message}`})}}).catch(n=>{console.error("Multi-page scan error:",n),r({success:!1,error:n.message})}),!0;if(e.action==="resize_window"){const{width:n,height:s}=e;return chrome.windows.getCurrent(o=>{chrome.windows.update(o.id,{width:n,height:s,state:"normal"}).then(()=>{r({success:!0})}).catch(i=>{console.error("Resize error:",i),r({success:!1,error:i.message})})}),!0}});
