import * as webllm from "https://esm.run/@mlc-ai/web-llm";

const chatHistoryDiv = document.getElementById("chat-history");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const statusDiv = document.getElementById("status");
const modelSelect = document.getElementById("model-select");

let engine = null;
let isGenerating = false;

let conversationMessages = [
    { role: "system", content: "CRITICAL INSTRUCTION: The user will provide prompts, questions, or tasks. Your job is to fulfill the user's request directly. Do NOT treat the user's request as a request to describe yourself or your behavior. Maintain a brutally honest, objective tone, and always use clean paragraphs, line breaks, and proper spacing." }
];

async function initModelSelector() {
    try {
        const modelList = webllm.prebuiltAppConfig.model_list;
        modelSelect.innerHTML = "";

        modelList.forEach((m) => {
            const option = document.createElement("option");
            option.value = m.model_id;
            option.text = m.model_id;
            modelSelect.appendChild(option);
        });

        modelSelect.disabled = false;
        const defaultModel = modelSelect.value;
        await loadModel(defaultModel);

    } catch (error) {
        statusDiv.innerText = "Error fetching model list: " + error.message;
        console.error(error);
    }
}

async function loadModel(modelName) {
    statusDiv.innerText = `Loading ${modelName}... (First time loading takes time)`;
    userInput.disabled = true;
    sendBtn.disabled = true;
    modelSelect.disabled = true;

    try {
        if (engine) {
            await engine.unload();
            engine = null;
        }

        engine = await webllm.CreateMLCEngine(modelName, {
            initProgressCallback: (p) => {
                statusDiv.innerText = p.text;
            }
        });

        statusDiv.innerText = `Ready! Using: ${modelName}`;
        userInput.disabled = false;
        sendBtn.disabled = false;
        modelSelect.disabled = false;
    } catch (error) {
        statusDiv.innerText = "Error: " + error.message;
        modelSelect.disabled = false;
        console.error(error);
        if (engine) {
            await engine.unload();
            engine = null;
        }
    }
}

modelSelect.onchange = async () => {
    const selectedModel = modelSelect.value;
    
    const switchMsg = document.createElement("div");
    switchMsg.className = "p-3 rounded-lg max-w-[85%] text-sm text-gray-600 dark:text-gray-400 italic self-center text-center";
    switchMsg.textContent = `Switching to ${selectedModel}... (Context reset)`;
    chatHistoryDiv.appendChild(switchMsg);
    chatHistoryDiv.scrollTop = chatHistoryDiv.scrollHeight;
    
    conversationMessages = [
        { role: "system", content: "You are a helpful, accurate, and concise AI assistant." }
    ];
    
    await loadModel(selectedModel);
};

async function sendMessage() {
    const text = userInput.value.trim();
    if (!text || !engine || isGenerating) return;

    isGenerating = true;
    userInput.value = "";
    userInput.disabled = true;
    sendBtn.disabled = true;

    const userMsgDiv = document.createElement("div");
    userMsgDiv.className = "p-3 rounded-lg max-w-[85%] sm:max-w-[75%] text-sm bg-blue-600 text-white self-end rounded-br-sm break-words shadow";
    userMsgDiv.textContent = "You: " + text;
    chatHistoryDiv.appendChild(userMsgDiv);
    chatHistoryDiv.scrollTop = chatHistoryDiv.scrollHeight;

    conversationMessages.push({ role: "user", content: text });

    const aiMsgDiv = document.createElement("div");
    aiMsgDiv.className = "p-3 rounded-lg max-w-[85%] sm:max-w-[75%] text-sm bg-gray-200 dark:bg-zinc-700 text-gray-800 dark:text-gray-100 self-start rounded-bl-sm break-words shadow";
    
    const aiLabel = document.createElement("b");
    aiLabel.textContent = "AI: ";
    aiMsgDiv.appendChild(aiLabel);

    const textSpan = document.createElement("span");
    textSpan.className = "ai-text whitespace-pre-wrap";
    aiMsgDiv.appendChild(textSpan);

    chatHistoryDiv.appendChild(aiMsgDiv);

    let fullResponse = "";
    try {
        const asyncStream = await engine.chat.completions.create({
            messages: conversationMessages,
            stream: true,
            temperature: 0.5,
            repetition_penalty: 1.1
        });

        for await (const chunk of asyncStream) {
            const delta = chunk.choices[0]?.delta?.content || "";
            fullResponse += delta;
            textSpan.textContent = fullResponse;
            chatHistoryDiv.scrollTop = chatHistoryDiv.scrollHeight;
        }

        if (fullResponse.trim()) {
            conversationMessages.push({ role: "assistant", content: fullResponse });
        }

    } catch (error) {
        console.error(error);
        textSpan.textContent = "Error generating response.";
    } finally {
        isGenerating = false;
        userInput.disabled = false;
        sendBtn.disabled = false;
        userInput.focus();
    }
}

sendBtn.onclick = sendMessage;
userInput.onkeypress = (e) => { if (e.key === 'Enter') sendMessage(); };

initModelSelector();

const darkModeBtn = document.getElementById("dark-mode-btn");
const savedTheme = localStorage.getItem("theme") || "light";

if (savedTheme === "dark") {
    document.documentElement.classList.add("dark");
    darkModeBtn.textContent = "☀️";
}

darkModeBtn.onclick = () => {
    if (document.documentElement.classList.contains("dark")) {
        document.documentElement.classList.remove("dark");
        localStorage.setItem("theme", "light");
        darkModeBtn.textContent = "🌙";
    } else {
        document.documentElement.classList.add("dark");
        localStorage.setItem("theme", "dark");
        darkModeBtn.textContent = "☀️";
    }
};