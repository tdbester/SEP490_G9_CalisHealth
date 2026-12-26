package com.calishealth.config;

import com.calishealth.service.WeeklyRhythm;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.time.Clock;

/** Enables @Scheduled jobs (media auto-cleanup). */
@Configuration
@EnableScheduling
public class SchedulingConfig {

    /** Dong ho chuan theo gio Viet Nam, tiem vao cac service can "hom nay" de test co dinh duoc ngay. */
    @Bean
    public Clock clock() {
        return Clock.system(WeeklyRhythm.ZONE);
    }
}
