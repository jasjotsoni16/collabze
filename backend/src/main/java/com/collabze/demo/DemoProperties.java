package com.collabze.demo;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param enabled seed the demo account and sample members, ideas and teams at startup (once; skipped when the
 *                demo account already exists)
 */
@ConfigurationProperties("app.demo")
record DemoProperties(boolean enabled) {
}
