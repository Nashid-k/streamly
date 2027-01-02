import { useCallback, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertCircle, CheckCircle2, MailCheck } from "lucide-react";
import { StreamlyLoader } from "../components/StreamlyLoader";
import { useAppAuth } from "../context/auth";
import { useI18n } from "../i18n";
import SEO from "../components/SEO";
import { buildSettingsHref, ROUTES } from "../constants/routes";
import { EASE_EDITORIAL } from "../design-system/motion";
import { Button } from "../ui";

export default function VerifyEmailPage() {
  const { t } = useI18n();
  const { completeEmailVerification } = useAppAuth();
  const [params] = useSearchParams();
  const token = params.get("token") || "";

  const [status, setStatus] = useState("idle");
  const [failure, setFailure] = useState("");
  const startedRef = useRef(false);

  const verify = useCallback(async () => {
    if (startedRef.current) return;
    if (!token) {
      setStatus("error");
      setFailure("missingToken");
      return;
    }
    startedRef.current = true;
    setStatus("working");
    const result = await completeEmailVerification(token);
    if (result.success) {
      setStatus("success");
      return;
    }
    setStatus("error");
    if (result.status === 410) setFailure("expired");
    else if (result.status === 409) setFailure("already");
    else setFailure("invalid");
  }, [token, completeEmailVerification]);

  const titleKey =
    {
      working: "authEmail.verifyWorking",
      success: "authEmail.verifySuccessTitle",
    }[status] ||
    (failure === "expired"
      ? "authEmail.verifyExpiredTitle"
      : failure === "already"
        ? "authEmail.verifyAlreadyTitle"
        : failure === "missingToken"
          ? "authEmail.verifyNoTokenTitle"
          : "authEmail.verifyInvalidTitle");

  const bodyKey =
    {
      success: "authEmail.verifySuccessBody",
      expired: "authEmail.verifyExpiredBody",
      already: "authEmail.verifyAlreadyBody",
      invalid: "authEmail.verifyInvalidBody",
      missingToken: "authEmail.verifyNoTokenBody",
    }[status === "success" ? "success" : failure] || "authEmail.verifyInvalidBody";

  return (
    <div className="st-verify-page">
      <SEO title="Verify Email" noindex />
      <motion.section
        className="st-verify-card"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.36, ease: EASE_EDITORIAL }}
        role={status === "idle" ? undefined : "status"}
        aria-live={status === "idle" ? undefined : "polite"}
      >
        {status === "idle" && (
          <>
            <span className="st-verify-icon">
              <MailCheck size={24} aria-hidden="true" />
            </span>
            <h1 className="st-page-title" style={{ fontSize: 26 }}>
              {t(token ? "authEmail.verifyConfirmTitle" : "authEmail.verifyNoTokenTitle")}
            </h1>
            <p className="st-page-subtitle" style={{ marginTop: 0 }}>
              {t(token ? "authEmail.verifyConfirmBody" : "authEmail.verifyNoTokenBody")}
            </p>
            <div style={{ marginTop: 8 }}>
              {token ? (
                <Button variant="primary" size="lg" onClick={verify}>
                  {t("authEmail.verifyConfirmButton")}
                </Button>
              ) : (
                <Link className="st-btn st-btn-primary st-btn-lg" to={buildSettingsHref("account")}>
                  {t("authEmail.verifyGoToSignIn")}
                </Link>
              )}
            </div>
          </>
        )}

        {status === "working" && (
          <>
            <span className="st-verify-icon">
              <StreamlyLoader size={24} label="" />
            </span>
            <h1 className="st-page-title" style={{ fontSize: 24 }}>{t(titleKey)}</h1>
          </>
        )}

        {status === "success" && (
          <>
            <span className="st-verify-icon" style={{ color: "var(--st-success)", borderColor: "rgba(34,197,94,0.35)", background: "rgba(34,197,94,0.12)" }}>
              <CheckCircle2 size={24} aria-hidden="true" />
            </span>
            <h1 className="st-page-title" style={{ fontSize: 26 }}>{t(titleKey)}</h1>
            <p className="st-page-subtitle" style={{ marginTop: 0 }}>{t(bodyKey)}</p>
            <Link className="st-btn st-btn-primary st-btn-lg" to={ROUTES.HOME}>
              {t("common.done")}
            </Link>
          </>
        )}

        {status === "error" && (
          <>
            <span className="st-verify-icon" style={{ color: "var(--st-danger)", borderColor: "rgba(239,68,68,0.35)", background: "rgba(239,68,68,0.12)" }}>
              <AlertCircle size={24} aria-hidden="true" />
            </span>
            <h1 className="st-page-title" style={{ fontSize: 26 }}>{t(titleKey)}</h1>
            <p className="st-page-subtitle" style={{ marginTop: 0 }}>{t(bodyKey)}</p>
            <Link className="st-btn st-btn-ghost st-btn-lg" to={buildSettingsHref("account")}>
              {t("authEmail.verifyGoToSignIn")}
            </Link>
          </>
        )}
      </motion.section>
    </div>
  );
}
