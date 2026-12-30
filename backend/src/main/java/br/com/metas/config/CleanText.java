package br.com.metas.config;

/** Limpeza dos textos digitados pela pessoa, igual em toda a API. */
public final class CleanText {

    /** Pede uma letra, número, pontuação ou símbolo. Um texto colado pode ter só caracteres invisíveis. */
    public static final String VISIBLE = "(?s).*[\\p{L}\\p{N}\\p{P}\\p{S}].*";

    private CleanText() {}

    /** Tira também o caractere nulo, que o PostgreSQL não aceita em textos. */
    public static String strip(String text) {
        return text == null ? null : text.replace("\0", "").strip();
    }
}
