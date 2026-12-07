package com.collabze.task;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;

class RankTests {

    @Test
    void ranksSortBetweenTheirNeighbours() {
        String first = Rank.between(null, null);
        String last = Rank.between(first, null);
        String top = Rank.between(null, first);
        String middle = Rank.between(first, last);
        assertThat(List.of(top, first, middle, last)).isSorted().doesNotHaveDuplicates();
        assertThat(List.of(top, first, middle, last)).allSatisfy(rank -> assertThat(rank).doesNotEndWith("0"));
    }

    /** The client (features/tasks/rank.ts) predicts these exact ranks for optimistic moves. */
    @Test
    void ranksMatchTheClientsCopyOfTheAlgorithm() {
        assertThat(Rank.between(null, null)).isEqualTo("i");
        assertThat(Rank.between("i", null)).isEqualTo("r");
        assertThat(Rank.between(null, "i")).isEqualTo("9");
        assertThat(Rank.between("i", "j")).isEqualTo("ii");
    }

    @Test
    void repeatedInsertsAtTheSameSpotStayOrdered() {
        String low = Rank.between(null, null);
        String high = Rank.between(low, null);
        for (int i = 0; i < 200; i++) {
            String next = Rank.between(low, high);
            assertThat(next).isGreaterThan(low).isLessThan(high).doesNotEndWith("0");
            high = next;
        }
        String top = Rank.between(null, null);
        for (int i = 0; i < 200; i++) {
            String next = Rank.between(null, top);
            assertThat(next).isLessThan(top).isNotEmpty().doesNotEndWith("0");
            top = next;
        }
    }

    @Test
    void randomMovesKeepAColumnStrictlyOrdered() {
        Random random = new Random(7);
        List<String> column = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            int at = random.nextInt(column.size() + 1);
            String before = at == 0 ? null : column.get(at - 1);
            String after = at == column.size() ? null : column.get(at);
            column.add(at, Rank.between(before, after));
        }
        assertThat(column).isSorted().doesNotHaveDuplicates();
    }

    @Test
    void neighboursInTheWrongOrderStillGiveARankBelowTheOneAbove() {
        assertThat(Rank.between("m", "c")).isGreaterThan("m");
    }
}
