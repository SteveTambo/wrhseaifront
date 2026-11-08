import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import {
  askAssistant,
  askMerchantAssistant,
  type AssistantContextMessage,
  type AssistantReply,
} from "../../api/assistantApi";
import type { AssistantMessage } from "./assistantSupportSession";

function getErrorMessage(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: string } } })
    ?.response?.data?.message;
  return message || fallback;
}

function getStatus(error: unknown) {
  return (error as { response?: { status?: number } })?.response?.status;
}

function getContext(messages: AssistantMessage[]): AssistantContextMessage[] {
  return messages
    .filter((item) => item.role === "buyer" || item.role === "assistant")
    .slice(-6)
    .map((item) => ({
      role: item.role === "buyer" ? "user" : "assistant",
      content: String(item.text).slice(0, 500),
    }));
}

export interface SendAssistantQuestionOptions {
  raw: string;
  isSending: boolean;
  inSupport: boolean;
  sendSupportText: (text: string) => Promise<void>;
  messages: AssistantMessage[];
  merchantMode: boolean;
  accountId: string;
  identityRef: MutableRefObject<string>;
  requestGenerationRef: MutableRefObject<number>;
  setMessages: Dispatch<SetStateAction<AssistantMessage[]>>;
  setDraft: Dispatch<SetStateAction<string>>;
  setError: Dispatch<SetStateAction<string | null>>;
  setIsSending: Dispatch<SetStateAction<boolean>>;
}

export async function sendAssistantQuestion(
  options: SendAssistantQuestionOptions,
) {
  const text = options.raw.trim();
  if (!text || options.isSending) return;
  if (options.inSupport) {
    await options.sendSupportText(text);
    return;
  }
  const question: AssistantMessage = {
    id: crypto.randomUUID(),
    role: "buyer",
    text,
  };
  const generation = options.requestGenerationRef.current;
  const sendAccountId = options.accountId;
  const context = getContext(options.messages);
  options.setMessages((prev) => [...prev, question]);
  options.setDraft("");
  options.setError(null);
  options.setIsSending(true);
  try {
    let answer: AssistantReply;
    if (options.merchantMode) {
      try {
        answer = await askMerchantAssistant(text, context);
      } catch (requestError) {
        if (getStatus(requestError) !== 403) throw requestError;
        answer = await askAssistant(text, context);
      }
    } else {
      answer = await askAssistant(text, context);
    }
    if (
      generation !== options.requestGenerationRef.current ||
      sendAccountId !== options.identityRef.current
    )
      return;
    options.setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        role: "assistant",
        text: answer.reply,
        products: answer.products,
      },
    ]);
  } catch (requestError) {
    if (
      generation !== options.requestGenerationRef.current ||
      sendAccountId !== options.identityRef.current
    )
      return;
    options.setMessages((prev) =>
      prev.filter((item) => item.id !== question.id),
    );
    options.setDraft(text);
    options.setError(
      getErrorMessage(
        requestError,
        "Couldn't reach the assistant. Try again shortly.",
      ),
    );
  } finally {
    if (
      generation === options.requestGenerationRef.current &&
      sendAccountId === options.identityRef.current
    )
      options.setIsSending(false);
  }
}
