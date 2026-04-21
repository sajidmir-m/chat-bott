import { useRef, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import MessageBubble from './MessageBubble';
import { FiMessageCircle, FiChevronUp, FiChevronDown } from 'react-icons/fi';

/**
 * ChatWindow
 * ===========
 * Scrollable message list with auto-scroll, AnimatePresence,
 * and empty state.
 */
export default function ChatWindow({
  messages,
  isLoading,
  onReplay,
  isMuted,
  onToggleMute,
}) {
  const bottomRef = useRef(null);
  const containerRef = useRef(null);
  const [showJumpDown, setShowJumpDown] = useState(false);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onScroll = () => {
      const atBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight < 80;
      setShowJumpDown(!atBottom);
    };

    onScroll();
    container.addEventListener('scroll', onScroll, { passive: true });
    return () => container.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => {
    containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Find the last AI message index
  const lastAIIndex = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'model') return i;
    }
    return -1;
  })();

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        padding: '20px 24px',
        display: 'flex',
        flexDirection: 'column',
        scrollBehavior: 'smooth',
      }}
    >
      {/* Empty state */}
      {messages.length === 0 && !isLoading && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '20px',
            textAlign: 'center',
            padding: '40px 20px',
          }}
        >
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              width: '80px',
              height: '80px',
              borderRadius: '24px',
              background: 'linear-gradient(135deg, var(--accent), var(--accent-hover))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 32px var(--accent-glow)',
            }}
          >
            <FiMessageCircle size={36} color="#fff" />
          </motion.div>

          <div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '24px',
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: '8px',
              }}
            >
              Start a Conversation
            </h2>
            <p
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: '14px',
                color: 'var(--text-secondary)',
                maxWidth: '360px',
                lineHeight: '1.6',
              }}
            >
              Ask me anything — I'm powered by Google Gemini and ready to help.
              Use the microphone for voice input! 🎙️
            </p>
          </div>

          {/* Suggestion chips */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              justifyContent: 'center',
              marginTop: '8px',
            }}
          >
            {[
              'Explain quantum computing',
              'Write a poem about space',
              'Tell me a fun fact',
            ].map((suggestion, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 + i * 0.1 }}
                style={{
                  padding: '8px 16px',
                  borderRadius: '999px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-secondary)',
                  color: 'var(--text-secondary)',
                  fontSize: '12px',
                  fontFamily: 'var(--font-body)',
                  cursor: 'default',
                }}
              >
                {suggestion}
              </motion.span>
            ))}
          </div>
        </motion.div>
      )}

      {/* Messages */}
      <AnimatePresence mode="popLayout">
        {messages.map((msg, index) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isLastAI={index === lastAIIndex}
            onReplay={onReplay}
            isMuted={isMuted}
            onToggleMute={onToggleMute}
          />
        ))}
      </AnimatePresence>

      {/* Typing indicator */}
      {isLoading && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          style={{
            display: 'flex',
            justifyContent: 'flex-start',
            padding: '4px 0',
          }}
        >
          <div
            style={{
              padding: '14px 20px',
              borderRadius: '18px 18px 18px 4px',
              background: 'var(--bubble-ai)',
              border: '1px solid var(--border)',
              display: 'flex',
              gap: '6px',
              alignItems: 'center',
            }}
          >
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                animate={{ y: [0, -6, 0] }}
                transition={{
                  duration: 0.6,
                  repeat: Infinity,
                  delay: i * 0.15,
                  ease: 'easeInOut',
                }}
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: 'var(--accent)',
                  opacity: 0.7,
                }}
              />
            ))}
          </div>
        </motion.div>
      )}

      <div ref={bottomRef} />

      <div
        style={{
          position: 'sticky',
          bottom: '12px',
          marginLeft: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          zIndex: 20,
        }}
      >
        <motion.button
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.95 }}
          onClick={scrollToTop}
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '999px',
            border: '1px solid var(--border)',
            background: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: 'var(--shadow)',
          }}
          title="Scroll to top"
        >
          <FiChevronUp size={16} />
        </motion.button>

        {showJumpDown && (
          <motion.button
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.95 }}
            onClick={scrollToBottom}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '999px',
              border: '1px solid var(--border)',
              background: 'var(--accent)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 8px 20px var(--accent-glow)',
            }}
            title="Scroll to bottom"
          >
            <FiChevronDown size={16} />
          </motion.button>
        )}
      </div>
    </div>
  );
}
