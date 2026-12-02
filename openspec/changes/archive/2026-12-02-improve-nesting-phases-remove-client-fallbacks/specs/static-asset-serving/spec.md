# Static asset serving specification

## Purpose

Defines strict delivery of the single-page application entry point and static resources without masking missing files as successful HTML responses.

## ADDED Requirements

### Requirement: The root path serves the application
The HTTP server SHALL serve the application entry document for `GET /` and `HEAD /`.

#### Scenario: Application root request
- **WHEN** a client requests the root path with GET
- **THEN** the server returns the built `index.html` with status 200 and HTML content type

### Requirement: Existing static files are served exactly
The HTTP server SHALL serve an existing file only from the built public root and SHALL retain immutable caching for fingerprinted assets.

#### Scenario: Existing fingerprinted asset
- **WHEN** a client requests an existing file below `/assets/`
- **THEN** the server returns that file with its correct content type and immutable cache policy

### Requirement: Missing static paths return not found
The HTTP server SHALL return status 404 for a path that does not resolve to an existing static file and SHALL NOT substitute the application entry document.

#### Scenario: Missing asset
- **WHEN** a client requests a static path that does not exist
- **THEN** the server returns status 404 instead of status 200 with `index.html`

#### Scenario: Unknown client-side path
- **WHEN** a client requests a non-root path that is not a built file
- **THEN** the server returns status 404 because this product has no pathname-based client routing contract
