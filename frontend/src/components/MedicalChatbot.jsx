import { useEffect, useRef, useState } from 'react';
import { MessageCircle, X, Send, Bot, Loader2 } from 'lucide-react';
import { queryAssistant, resolveImageUrl } from '../services/inventoryService';
import BoxImagePreviewModal from './BoxImagePreviewModal';
import './MedicalChatbot.css';

const WELCOME_MSG = {
  id: 'welcome',
  role: 'bot',
  text:
    'Vanakkam! I am Muthu Medical Assistant.\nAsk me about any medicine name, storage box, brand, combination, purpose, or quantity (e.g., "Where is TELMA?" or "PAN 40").',
};

export default function MedicalChatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MSG]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [previewItem, setPreviewItem] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, open]);

  async function handleSend() {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: trimmed },
    ]);
    setInput('');
    setLoading(true);

    try {
      const result = await queryAssistant(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: 'bot',
          text: result.reply,
          matches: Array.isArray(result.matches) ? result.matches : [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text: err.message || 'Sorry, I could not query the inventory API right now.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <>
      {open && (
        <section className="chatbot-panel" aria-label="Muthu Medical Assistant chat">
          <div className="chatbot-header">
            <div className="chatbot-header-left">
              <div className="chatbot-avatar">
                <Bot size={20} />
              </div>
              <div>
                <div className="chatbot-title">Muthu Medical Assistant</div>
                <div className="chatbot-status">Connected to SQL Server inventory</div>
              </div>
            </div>
            <button
              type="button"
              className="chatbot-close"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
            >
              <X size={18} />
            </button>
          </div>

          <div className="chatbot-messages">
            {messages.map((m) => (
              <div key={m.id} className={`chat-msg-group ${m.role}`}>
                <div className={`chat-bubble ${m.role}`}>
                  {m.text}
                </div>
                {m.role === 'bot' && m.matches?.length > 0 && (
                  <div className="chat-matches-grid">
                    {m.matches.slice(0, 4).map((item) => {
                      const imgUrl = resolveImageUrl(item.boxImagePath);
                      if (!imgUrl) return null;
                      return (
                        <button
                          key={item.medicineId}
                          type="button"
                          className="chat-match-card"
                          onClick={() => setPreviewItem(item)}
                          title={`Click to enlarge ${item.boxName}`}
                        >
                          <img
                            src={imgUrl}
                            alt={`${item.boxName} storage box`}
                            className="chat-match-img"
                            loading="lazy"
                          />
                          <span className="chat-match-name">{item.medicineName}</span>
                          <span className="chat-match-box">BOX: {item.boxName}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="chat-typing">
                <Loader2 size={14} className="spin" />
                <span>Searching live inventory...</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="chatbot-input-row">
            <input
              type="text"
              className="input"
              style={{ height: 40, fontSize: '0.88rem' }}
              placeholder="Ask e.g. Where is TELMA?"
              value={input}
              onChange={(e) => setInput(e.target.value.toUpperCase())}
              onKeyDown={handleKeyDown}
              disabled={loading}
            />
            <button
              type="button"
              className="btn btn-primary btn-icon"
              style={{ height: 40, width: 40, flexShrink: 0 }}
              onClick={handleSend}
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              <Send size={17} />
            </button>
          </div>

          <div className="chatbot-disclaimer">
            Inventory finder only. Consult a doctor or pharmacist for medical advice.
          </div>
        </section>
      )}

      <button
        type="button"
        className="chatbot-fab"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Close Muthu Medical Assistant' : 'Open Muthu Medical Assistant'}
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
        <span>{open ? 'Close' : 'Assistant'}</span>
      </button>

      <BoxImagePreviewModal
        item={previewItem}
        onClose={() => setPreviewItem(null)}
      />
    </>
  );
}
