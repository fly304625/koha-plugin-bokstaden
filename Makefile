# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

PERL_FILES := $(shell find Koha t -name '*.pm' -o -name '*.t')

.PHONY: check lint lint-perl lint-frontend test test-perl test-frontend docs build kpz tidy clean

check: lint test docs build
	./scripts/check-no-external-urls.sh

lint: lint-perl lint-frontend

lint-perl:
	./scripts/check-tidy.sh
	perlcritic --profile .perlcriticrc Koha t

lint-frontend:
	cd frontend && npm run typecheck && npm run lint

test: test-perl test-frontend

test-perl:
	prove -I. -r t/unit

test-frontend:
	cd frontend && npm test

docs:
	./scripts/check-docs-parity.sh
	./scripts/check-version.sh

build:
	cd frontend && npm run build

kpz: build
	./scripts/build-kpz.sh dist

tidy:
	perltidy --profile=.perltidyrc -b -bext='/' $(PERL_FILES)
	cd frontend && npm run format

clean:
	rm -rf dist frontend/coverage Koha/Plugin/Bokstaden/assets Koha/Plugin/Bokstaden/staticapi.json Koha/Plugin/Bokstaden/bundle.json \
		Koha/Plugin/Bokstaden/THIRD-PARTY-NOTICES.txt
