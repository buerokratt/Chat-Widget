export interface WidgetEnv {
  RUUTER_API_URL: string;
  NOTIFICATION_NODE_URL: string;
  NOTIFICATIONS_VAPID_PUBLIC_KEY: string;
  ENVIRONMENT: string;
  TIM_AUTHENTICATION_URL: string;
  ORGANIZATION_NAME: string;
  OFFICE_HOURS?: { TIMEZONE: string; BEGIN: number; END: number; DAYS: number[] };
  ENABLE_HIDDEN_FEATURES: string;
  SMAX_INTEGRATION: { enabled: boolean };
  FEEDBACK_RATING_COLORS_ENABLED: string;
  ENABLE_MULTI_DOMAIN: string;
  WIDGET_DOMAIN: string;
  WIDGET_HEIGHT: number;
  WIDGET_WIDTH: number;
  STREAM_TYPING_SPEED: number;
  IFRAME_TARGET_OIRGIN: string;
  FALLBACK_LANGUAGE: string;
  [key: string]: unknown;
}

export const defaultWidgetConfig: Record<string, string> = {
  widgetProactiveSeconds: '5',
  isWidgetActive: 'false',
  widgetDisplayBubbleMessageSeconds: '5',
  widgetBubbleMessageText: '',
  widgetColor: '#003CFF',
  widgetAnimation: 'shockwave',
  isBurokrattActive: 'true',
  showIdleWarning: 'false',
  chatActiveDuration: '900',
  idleMessage: '',
  showAutoCloseText: 'false',
  autoCloseText: '',
  feedbackActive: 'false',
  feedbackQuestion: '',
  feedbackNoticeActive: 'false',
  feedbackNotice: '',
  isFiveRatingScale: 'false',
  instantlyOpenChatWidget: 'false',
  showSubTitle: 'false',
  subTitle: '',
  responseWaitingTime: '0',
  responseProcessingNotice: '',
};

export const greetingMessage = {
  isActive: true,
  type: 'message',
  est: 'Tere! Olen Bürokratt. Kuidas saan aidata?',
  eng: 'Hello! I am Bürokratt. How can I help?',
};

export const emergencyNoticeOff = {
  emergencyNoticeText: '',
  emergencyNoticeStartISO: '',
  emergencyNoticeEndISO: '',
  isEmergencyNoticeVisible: 'false',
};
