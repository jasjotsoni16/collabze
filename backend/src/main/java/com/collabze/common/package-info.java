/**
 * Shared kernel: error types, web error handling and small cross-cutting helpers.
 * <p>
 * Declared OPEN so every module may use its sub-packages. Keep it small: business logic belongs in a
 * feature module, never here.
 */
@ApplicationModule(type = ApplicationModule.Type.OPEN)
package com.collabze.common;

import org.springframework.modulith.ApplicationModule;
