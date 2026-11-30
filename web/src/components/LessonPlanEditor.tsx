"use client";
import { useState } from "react";
import type { LessonPlan, LessonPlanContent } from "@/lib/api";

interface Props {
  plan: LessonPlanContent;
  savedAt?: string | null;
  readOnly?: boolean;
  saving?: boolean;
  onChange?: (updated: LessonPlanContent) => void;
  onSave?: () => void;
}

const SECTIONS: { key: keyof LessonPlanContent; label: string; icon: string; isArray: boolean }[] = [
  { key: "learningOutcomes", label: "Learning Outcomes", icon: "🎯", isArray: true },
  { key: "introduction",     label: "Introduction Activity", icon: "🚀", isArray: false },
  { key: "mainActivities",   label: "Main Learning Activities", icon: "📖", isArray: true },
  { key: "resources",        label: "Resources Required", icon: "🧰", isArray: true },
  { key: "differentiation",  label: "Differentiation Strategies", icon: "♿", isArray: false },
  { key: "assessment",       label: "Assessment Task", icon: "✅", isArray: false },
  { key: "reflection",       label: "Teacher Reflection", icon: "💭", isArray: false },
];

export default function LessonPlanEditor({ plan, savedAt, readOnly = false, saving = false, onChange, onSave }: Props) {
  const [expanded, setExpanded] = useState<string | null>("learningOutcomes");

  const handleChange = (key: keyof LessonPlanContent, value: string) => {
    if (!onChange) return;
    const section = SECTIONS.find(s => s.key === key)!;
    if (section.isArray) {
      onChange({ ...plan, [key]: value.split("\n").filter(l => l.trim()) });
    } else {
      onChange({ ...plan, [key]: value });
    }
  };

  const getValue = (key: keyof LessonPlanContent): string => {
    const v = plan[key];
    if (Array.isArray(v)) return v.join("\n");
    return (v as string) ?? "";
  };

  return (
    <div>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {SECTIONS.map(section => {
          const isOpen = expanded === section.key;
          return (
            <div key={section.key} style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: "14px", overflow: "hidden" }}>
              <button
                onClick={() => setExpanded(isOpen ? null : section.key)}
                style={{ width: "100%", padding: "14px 18px", background: "transparent", border: "none", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px", fontWeight: 700, color: "var(--white)" }}>
                  <span>{section.icon}</span>
                  {section.label}
                </span>
                <span style={{ color: "var(--white-faint)", fontSize: "16px", transition: "transform 0.2s", transform: isOpen ? "rotate(180deg)" : "none" }}>▼</span>
              </button>

              {isOpen && (
                <div style={{ padding: "0 18px 16px" }}>
                  {section.isArray && !readOnly && (
                    <p style={{ fontSize: "11px", color: "var(--white-faint)", marginBottom: "6px" }}>One item per line</p>
                  )}
                  {readOnly ? (
                    <div style={{ fontSize: "14px", color: "var(--white-muted)", lineHeight: 1.7 }}>
                      {section.isArray
                        ? (plan[section.key] as string[]).map((item, i) => (
                            <div key={i} style={{ display: "flex", gap: "8px", marginBottom: "4px" }}>
                              <span style={{ color: "var(--green)", fontWeight: 700, minWidth: "16px" }}>{i + 1}.</span>
                              <span>{item}</span>
                            </div>
                          ))
                        : <p>{getValue(section.key)}</p>
                      }
                    </div>
                  ) : (
                    <textarea
                      value={getValue(section.key)}
                      onChange={e => handleChange(section.key, e.target.value)}
                      rows={section.isArray ? 5 : 4}
                      style={{
                        width: "100%", background: "var(--black-soft)", border: "1.5px solid var(--black-border)",
                        borderRadius: "10px", padding: "10px 14px", color: "var(--white)", fontSize: "13px",
                        resize: "vertical", outline: "none", fontFamily: "var(--font-body)", lineHeight: 1.6,
                      }}
                      onFocus={e => { e.currentTarget.style.borderColor = "var(--green)"; }}
                      onBlur={e => { e.currentTarget.style.borderColor = "var(--black-border)"; }}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!readOnly && onSave && (
        <div style={{ marginTop: "16px", display: "flex", alignItems: "center", gap: "12px" }}>
          <button
            onClick={onSave}
            disabled={saving}
            style={{
              padding: "12px 28px", borderRadius: "12px", background: "var(--green)", color: "var(--black)",
              fontWeight: 700, fontSize: "14px", border: "none", cursor: saving ? "not-allowed" : "pointer",
              opacity: saving ? 0.6 : 1, display: "flex", alignItems: "center", gap: "8px",
            }}
          >
            {saving ? <><span className="animate-spin" style={{ display: "inline-block", width: 14, height: 14, border: "2px solid rgba(0,0,0,0.2)", borderTopColor: "black", borderRadius: "50%" }} />Saving...</> : "💾 Save Plan"}
          </button>
          {savedAt && (
            <span style={{ fontSize: "12px", color: "var(--white-faint)" }}>
              Last saved {new Date(savedAt).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
