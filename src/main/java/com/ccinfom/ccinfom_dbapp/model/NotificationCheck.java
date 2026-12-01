package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDateTime;
import java.util.List;

public record NotificationCheck(String token, String patNo, String disease,
        LocalDateTime checkedAt, List<String> snapshot, State state) {
    public enum State {
        CHECKED, CONFIRMED
    }

    public NotificationCheck confirm() {
        if (state != State.CHECKED) {
            throw new IllegalArgumentException("Check existing notifications before registration.");
        }
        return new NotificationCheck(token, patNo, disease, checkedAt, snapshot, State.CONFIRMED);
    }
}
