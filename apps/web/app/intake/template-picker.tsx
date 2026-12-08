'use client'
import { useId } from 'react'
import { DesignArtwork, slideDesigns, type DesignId } from '@classroom/slides'
import { Icon } from '../foundation/icons'

export type AiInputMode = 'instruction' | 'source'
export type AiSourceStyle = 'giải thích' | 'rút gọn' | 'gợi ý ghi chú'

type PickerProps = {
  selected: DesignId
  inputMode: AiInputMode
  setInputMode: (mode: AiInputMode) => void
  instruction: string
  setInstruction: (text: string) => void
  sourceText: string
  setSourceText: (text: string) => void
  sourceStyle: AiSourceStyle
  setSourceStyle: (style: AiSourceStyle) => void
  slideCount: number
  setSlideCount: (count: number) => void
  audience: string
  setAudience: (text: string) => void
  append: boolean
  error: string
  setSelected: (id: DesignId) => void
  onClose: () => void
  onGenerate: () => void
}
const maxInstruction = 12000

const sourceStyles: { id: AiSourceStyle; label: string; desc: string }[] = [
  {
    id: 'giải thích',
    label: 'Chia ý thành chuỗi slide',
    desc: 'Tách văn bản dài thành mạch bài giảng từng bước dễ theo dõi.',
  },
  {
    id: 'rút gọn',
    label: 'Rút gọn đoạn dài',
    desc: 'Cô đọng ý cốt lõi lên slide, chuyển chi tiết sang ghi chú.',
  },
  {
    id: 'gợi ý ghi chú',
    label: 'Kèm ghi chú thuyết trình',
    desc: 'Tạo slide súc tích đi kèm lời giảng và câu hỏi gợi mở chi tiết.',
  },
]

export function TemplatePicker({
  selected,
  inputMode,
  setInputMode,
  instruction,
  setInstruction,
  sourceText,
  setSourceText,
  sourceStyle,
  setSourceStyle,
  slideCount,
  setSlideCount,
  audience,
  setAudience,
  append,
  error,
  setSelected,
  onClose,
  onGenerate,
}: PickerProps) {
  const groupId = useId()
  const requestId = useId()
  const sourceId = useId()
  const countValid = Number.isInteger(slideCount) && slideCount >= 2 && slideCount <= 20
  const activeText = inputMode === 'source' ? sourceText : instruction
  const canSubmit =
    activeText.trim().length > 0 &&
    activeText.length <= maxInstruction &&
    (inputMode === 'instruction' || countValid)

  return (
    <form
      className="ai-picker"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSubmit) onGenerate()
      }}
    >
      <fieldset className="ai-picker-fieldset">
        <legend>Chọn mẫu thiết kế</legend>
        <div className="ai-picker-grid">
          {slideDesigns.map((template) => (
            <label
              key={template.id}
              className={'ai-picker-card' + (selected === template.id ? ' is-selected' : '')}
            >
              <input
                type="radio"
                name={groupId}
                value={template.id}
                checked={selected === template.id}
                onChange={() => setSelected(template.id)}
              />
              <DesignArtwork id={template.id} thumbnail />
              <span className="ai-picker-card-name">
                <span>{template.name}</span>
                {selected === template.id && (
                  <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
                    <circle cx="10" cy="10" r="9" fill="#6047C8" />
                    <path
                      d="m6 10 2.7 2.7L14 7.4"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="ai-mode-tabs" role="group" aria-label="Nguồn khởi tạo AI">
        <button
          type="button"
          className={'ai-mode-tab' + (inputMode === 'instruction' ? ' is-active' : '')}
          aria-pressed={inputMode === 'instruction'}
          onClick={() => setInputMode('instruction')}
        >
          Từ chủ đề / yêu cầu
        </button>
        <button
          type="button"
          className={'ai-mode-tab' + (inputMode === 'source' ? ' is-active' : '')}
          aria-pressed={inputMode === 'source'}
          onClick={() => setInputMode('source')}
        >
          Dán văn bản / giáo trình
        </button>
      </div>

      {inputMode === 'instruction' ? (
        <div className="ai-picker-request">
          <label htmlFor={requestId}>Yêu cầu của bạn</label>
          <textarea
            id={requestId}
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
            maxLength={maxInstruction}
            rows={3}
            aria-describedby={requestId + '-hint'}
            placeholder="Tạo bài giảng 5 slide giải thích vì sao có ngày và đêm trên Trái Đất, dễ hiểu, có ví dụ minh họa."
          />
          <p id={requestId + '-hint'}>
            Mô tả chủ đề, đối tượng học, số slide và nội dung mong muốn bằng ngôn ngữ tự nhiên.
          </p>
        </div>
      ) : (
        <div className="ai-picker-request ai-source-panel">
          <div className="ai-source-head">
            <label htmlFor={sourceId}>Nội dung có sẵn (giáo trình, đề cương, bài đọc)</label>
            <small>{sourceText.length.toLocaleString('vi-VN')} / 12.000 ký tự</small>
          </div>
          <textarea
            id={sourceId}
            value={sourceText}
            onChange={(event) => setSourceText(event.target.value)}
            maxLength={maxInstruction}
            rows={3}
            placeholder="Dán đoạn văn bản dài, ghi chép bài giảng hoặc mục tiêu chương học vào đây để AI chia slide, rút gọn hoặc gợi ý lời giảng…"
          />
          <div className="ai-style-group" role="group" aria-label="Cách xử lý văn bản">
            {sourceStyles.map((item) => (
              <button
                key={item.id}
                type="button"
                className={'ai-style-pill' + (sourceStyle === item.id ? ' is-active' : '')}
                aria-pressed={sourceStyle === item.id}
                title={item.desc}
                onClick={() => setSourceStyle(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="ai-source-meta">
            <label>
              Số slide mong muốn (2–20)
              <input
                type="number"
                min={2}
                max={20}
                value={slideCount}
                onChange={(event) => setSlideCount(Number(event.target.value))}
              />
            </label>
            <label>
              Đối tượng người học (tùy chọn)
              <input
                type="text"
                maxLength={200}
                value={audience}
                onChange={(event) => setAudience(event.target.value)}
                placeholder="VD: Sinh viên năm 2 CNTT"
              />
            </label>
          </div>
        </div>
      )}

      {error && (
        <p className="ai-picker-error" role="alert">
          {error}
        </p>
      )}
      {activeText.length > maxInstruction && (
        <p className="ai-picker-error" role="alert">
          Hãy rút gọn phần nguồn còn tối đa 12.000 ký tự.
        </p>
      )}
      <footer className="ai-picker-footer">
        <button type="button" className="ai-picker-cancel" onClick={onClose}>
          Hủy
        </button>
        <button type="submit" className="ai-picker-primary" disabled={!canSubmit}>
          <Icon name="spark" />
          {append ? 'Tạo thêm slide' : 'Tạo bài giảng'}
        </button>
      </footer>
    </form>
  )
}
