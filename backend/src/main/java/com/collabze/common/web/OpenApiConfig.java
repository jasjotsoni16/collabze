package com.collabze.common.web;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.info.Info;
import org.springframework.context.annotation.Configuration;

/** Metadata for the generated OpenAPI document. Swagger UI is enabled only in the dev profile. */
@Configuration(proxyBeanMethods = false)
@OpenAPIDefinition(info = @Info(
        title = "Collabze API",
        version = "v1",
        description = "Post project ideas, find teammates, build together and ship."))
class OpenApiConfig {
}
