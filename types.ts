
export interface Question {
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  category: string;
  difficulty: string;
}

export enum GameStatus {
  IDLE = 'IDLE',
  LOADING = 'LOADING',
  PLAYING = 'PLAYING',
  SHOWING_RESULT = 'SHOWING_RESULT',
  GAMEOVER = 'GAMEOVER',
  SHOP = 'SHOP',
  WATCHING_AD = 'WATCHING_AD',
  SETTINGS = 'SETTINGS'
}

export interface Lifelines {
  fiftyFifty: number;
  timeFreeze: number;
  skip: number;
}

export type Language = 'ar' | 'en';
