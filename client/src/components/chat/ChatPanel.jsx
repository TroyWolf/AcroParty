import { useState, useRef, useEffect } from 'react';
import { useGame } from '../../context/GameContext.jsx';
import socket from '../../socket/socketClient.js';
import { EVENTS } from '../../socket/events.js';
import { playerColor } from '../../utils/playerColor.js';
import { IconSend } from '../ui/Icons.jsx';
import styles from './ChatPanel.module.css';

export default function ChatPanel() {
  const { state } = useGame();
  const [input, setInput] = useState('');
  const listRef = useRef(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [state.chatMessages]);

  function send(e) {
    e.preventDefault();
    if (!input.trim()) return;
    socket.emit(EVENTS.CHAT_MESSAGE, { text: input.trim() });
    setInput('');
  }

  const myId = state.me?.socketId;
  const myNick = state.me?.nickname;

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <span className={styles.title}>Green Room</span>
        <span className={styles.sub}>chat</span>
      </div>
      <div className={styles.messages} ref={listRef}>
        {state.chatMessages.length === 0 && (
          <p className={styles.empty}>Say hi 👋 — trash talk is encouraged.</p>
        )}
        {state.chatMessages.map((msg, i) => {
          if (msg.isSystem) {
            return (
              <div key={msg.id} className={styles.system}>
                <span>{msg.text}</span>
              </div>
            );
          }
          const prev = state.chatMessages[i - 1];
          const grouped = prev && !prev.isSystem && prev.nickname === msg.nickname;
          const mine = msg.senderSocketId === myId || (!msg.senderSocketId && msg.nickname === myNick);
          const c = playerColor(msg.nickname);
          return (
            <div
              key={msg.id}
              className={`${styles.msg} ${mine ? styles.mine : ''} ${grouped ? styles.grouped : ''}`}
            >
              {!grouped && !mine && (
                <span className={styles.nick} style={{ color: c.bg }}>{msg.nickname}</span>
              )}
              <span
                className={styles.bubble}
                style={mine ? undefined : { '--edge': c.bg }}
              >
                {msg.text}
              </span>
            </div>
          );
        })}
      </div>
      <form className={styles.form} onSubmit={send}>
        <input
          className={styles.input}
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Say something…"
          maxLength={200}
          autoComplete="off"
          enterKeyHint="send"
          aria-label="Chat message"
        />
        <button
          type="submit"
          className={styles.sendBtn}
          disabled={!input.trim()}
          aria-label="Send"
          // Keep focus in the input: blurring it closes the keyboard and
          // re-shows the bottom nav, which shifts the button out from under
          // the tap so the send never fires.
          onMouseDown={e => e.preventDefault()}
        >
          <IconSend width={18} height={18} />
        </button>
      </form>
    </div>
  );
}
