package br.com.metas;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** Para o relógio às 22h30 de 15/06/2027 em São Paulo, quando em UTC já é dia 16. */
@TestConfiguration(proxyBeanMethods = false)
public class FixedClockConfiguration {

    @Bean
    @Primary
    Clock fixedClock() {
        return Clock.fixed(Instant.parse("2027-06-16T01:30:00Z"), ZoneId.of("America/Sao_Paulo"));
    }
}
